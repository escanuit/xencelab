// Combat déterministe entre deux cortèges. Même seed + mêmes plateaux = même combat, image par image.
import { rng } from './rng.js';
import { UNITS, statsOf, activeBonuses } from './units.js';

export const COLS = 7, ROWS = 3; // par camp
export const DT = 0.1, MAX_T = 30, FRAME_EVERY = 2;
const SPEED = 1.5;

// row 0 = devant. Camp 0 en bas (y 0..2, devant = 2), camp 1 en haut (y 3..5, devant = 3).
export const worldPos = (side, x, row) => ({ x: x + 0.5, y: side === 0 ? 2 - row + 0.5 : 3 + row + 0.5 });

function buildSide(side, board) {
  const ids = board.map((p) => p.id);
  const bon = activeBonuses(ids);
  const lv = (k) => bon[k] || 0;
  const team = {
    capMult: [1, 1.3, 1.75][lv('verre')],
    chargeMult: [1, 1.25, 1.6][lv('souffleur')],
    vitTeam: [1, 1.08, 1.18][lv('rouage')],
    bouclier: [0, 120, 280][lv('porcelaine')],
    bonus: bon,
  };
  const units = board.map((p, i) => {
    const u = UNITS[p.id];
    const s = statsOf(p.id, p.rang);
    let pv = s.pv, armure = s.armure, vit = s.vit * team.vitTeam, atq = s.atq, vol = 0, doubleEvery = 0;
    if (u.matiere === 'laiton') armure += [0, 20, 45][lv('laiton')];
    if (u.matiere === 'osier') vit *= [1, 1.25, 1.6][lv('osier')];
    if (u.matiere === 'suie') vol = [0, 0.2, 0.45][lv('suie')];
    if (u.metier === 'rempart') pv += [0, 250, 650][lv('rempart')];
    if (u.metier === 'duelliste') atq = Math.round(atq * [1, 1.2, 1.5][lv('duelliste')]);
    if (u.metier === 'arbaletrier') doubleEvery = [0, 3, 2][lv('arbaletrier')];
    const w = worldPos(side, p.x, p.row);
    return {
      side, k: i, id: p.id, rang: p.rang, cible: p.cible || 'proche', metier: u.metier,
      x: w.x, y: w.y, pv, pvMax: pv, atq, vit, portee: s.portee, armure, vol, doubleEvery,
      charge: 0, chargeMax: s.charge, cap: { ...s.cap, v: Math.round(s.cap.v * team.capMult) },
      bouclier: team.bouclier, stun: 0, next: 0.4 + i * 0.05, target: null, alive: true, nAtk: 0,
      degats: 0, soins: 0, kills: 0,
    };
  });
  return { units, team };
}

export function simulateCombat({ seed, boards, record = false }) {
  const R = rng(seed);
  const sides = [buildSide(0, boards[0]), buildSide(1, boards[1])];
  const all = [...sides[0].units, ...sides[1].units];
  all.forEach((u, i) => { u.uid = i; });
  const events = [];
  const frames = [];
  let t = 0;
  const ev = (e) => { if (record) events.push({ t: Math.round(t * 100) / 100, ...e }); };
  const enemies = (u) => all.filter((o) => o.alive && o.side !== u.side);
  const allies = (u) => all.filter((o) => o.alive && o.side === u.side);
  const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const nearest = (u, list) => { let best = null, bd = Infinity; for (const o of list) { const d = d2(u, o) + R() * 1e-6; if (d < bd) { bd = d; best = o; } } return best; };

  function pickTarget(u) {
    const en = enemies(u);
    if (!en.length) return null;
    const c = u.cible;
    if (c === 'fragile') return en.reduce((a, b) => (b.pv < a.pv ? b : a));
    if (c === 'dangereux') return en.reduce((a, b) => (b.atq > a.atq ? b : a));
    const metier = { arbaletriers: 'arbaletrier', souffleurs: 'souffleur', rouages: 'rouage', remparts: 'rempart', duellistes: 'duelliste' }[c];
    if (metier) { const f = en.filter((o) => o.metier === metier); if (f.length) return nearest(u, f); }
    return nearest(u, en);
  }

  function hit(src, dst, raw, kind, ignoreArmor = false) {
    if (!dst.alive) return 0;
    let dmg = ignoreArmor ? raw : raw * (100 / (100 + dst.armure));
    dmg = Math.round(dmg);
    let left = dmg;
    if (dst.bouclier > 0) { const a = Math.min(dst.bouclier, left); dst.bouclier -= a; left -= a; }
    dst.pv -= left;
    src.degats += dmg;
    dst.charge = Math.min(dst.chargeMax, dst.charge + 4 * sides[dst.side].team.chargeMult);
    if (src.vol) { const h = Math.round(dmg * src.vol); src.pv = Math.min(src.pvMax, src.pv + h); src.soins += h; }
    ev({ k: kind, a: src.uid, b: dst.uid, v: dmg });
    if (dst.pv <= 0) { dst.alive = false; dst.pv = 0; src.kills++; ev({ k: 'mort', a: dst.uid, par: src.uid }); }
    return dmg;
  }

  function cast(u) {
    const c = u.cap;
    const tg = u.target && u.target.alive ? u.target : pickTarget(u);
    ev({ k: 'cap', a: u.uid, type: c.type, b: tg ? tg.uid : null });
    switch (c.type) {
      case 'bouclier': u.bouclier += c.v; break;
      case 'frappe': if (tg) hit(u, tg, c.v, 'capcoup', true); break;
      case 'etourdir': if (tg) { hit(u, tg, c.v, 'capcoup', true); tg.stun = Math.max(tg.stun, t + c.d); } break;
      case 'onde': if (tg) for (const o of enemies(u)) if (d2(o, tg) <= 1.6 ** 2) hit(u, o, c.v, 'capcoup', true); break;
      case 'salve': {
        const en = enemies(u);
        for (let i = 0; i < 3 && en.length; i++) { const j = Math.floor(R() * en.length); hit(u, en[j], c.v, 'captir', true); en.splice(j, 1); }
        break;
      }
      case 'soin': {
        const al = allies(u); const w = al.reduce((a, b) => (b.pv / b.pvMax < a.pv / a.pvMax ? b : a));
        const h = Math.min(c.v, w.pvMax - w.pv); w.pv += h; u.soins += h; ev({ k: 'soin', a: u.uid, b: w.uid, v: Math.round(h) });
        break;
      }
      case 'soin_equipe':
        for (const w of allies(u)) { const h = Math.min(c.v, w.pvMax - w.pv); w.pv += h; u.soins += h; }
        ev({ k: 'soin', a: u.uid, b: null, v: c.v });
        break;
    }
  }

  const snap = () => frames.push(all.map((u) => [Math.round(u.x * 100) / 100, Math.round(u.y * 100) / 100, Math.max(0, Math.round(u.pv)), Math.round(u.bouclier), Math.round((u.charge / u.chargeMax) * 100), u.stun > t ? 1 : 0]));

  let tick = 0;
  if (record) snap();
  let vainqueur = null;
  while (true) {
    t = Math.round((tick + 1) * DT * 10) / 10;
    tick++;
    // ordre de jeu mélangé à chaque tick (seedé) pour ne pas avantager un camp
    const order = all.filter((u) => u.alive);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const u of order) {
      if (!u.alive || u.stun > t) continue;
      if (!u.target || !u.target.alive) u.target = pickTarget(u);
      const tg = u.target;
      if (!tg) continue;
      const dist = Math.sqrt(d2(u, tg));
      if (dist > u.portee + 0.15) {
        const step = Math.min(SPEED * DT, dist - u.portee);
        u.x += ((tg.x - u.x) / dist) * step; u.y += ((tg.y - u.y) / dist) * step;
      } else if (t >= u.next) {
        u.next = t + 1 / u.vit;
        u.nAtk++;
        const ranged = u.portee >= 2;
        hit(u, tg, u.atq, ranged ? 'tir' : 'coup');
        if (u.doubleEvery && u.nAtk % u.doubleEvery === 0 && tg.alive) hit(u, tg, u.atq, 'tir');
        u.charge += 10 * sides[u.side].team.chargeMult;
        if (u.charge >= u.chargeMax) { u.charge = 0; cast(u); }
      }
    }
    // séparation douce
    const alive = all.filter((u) => u.alive);
    for (let i = 0; i < alive.length; i++) for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i], b = alive[j];
      const dx = b.x - a.x, dy = b.y - a.y; const d = Math.sqrt(dx * dx + dy * dy) || 0.001;
      if (d < 0.75) { const p = (0.75 - d) / 2; a.x -= (dx / d) * p; a.y -= (dy / d) * p; b.x += (dx / d) * p; b.y += (dy / d) * p; }
    }
    for (const u of alive) { u.x = Math.min(6.7, Math.max(0.3, u.x)); u.y = Math.min(5.7, Math.max(0.3, u.y)); }
    if (record && tick % FRAME_EVERY === 0) snap();
    const v0 = sides[0].units.some((u) => u.alive), v1 = sides[1].units.some((u) => u.alive);
    if (!v0 || !v1) { vainqueur = v0 ? 0 : v1 ? 1 : -1; break; }
    if (t >= MAX_T) {
      const score = (s) => sides[s].units.reduce((a, u) => a + (u.alive ? u.pv / u.pvMax : 0), 0);
      const a = score(0), b = score(1);
      vainqueur = Math.abs(a - b) < 1e-9 ? -1 : a > b ? 0 : 1;
      break;
    }
  }
  if (record && tick % FRAME_EVERY !== 0) snap();
  const survivants = [0, 1].map((s) => sides[s].units.filter((u) => u.alive).length);
  const out = {
    vainqueur, duree: t, survivants,
    bonus: [sides[0].team.bonus, sides[1].team.bonus],
    stats: all.map((u) => ({ side: u.side, id: u.id, degats: Math.round(u.degats), soins: Math.round(u.soins), kills: u.kills, vivant: u.alive })),
  };
  if (record) {
    out.unites = all.map((u) => ({ uid: u.uid, side: u.side, id: u.id, rang: u.rang, pvMax: u.pvMax, portee: u.portee, cap: u.cap.type }));
    out.frames = frames; out.evenements = events; out.dt = DT * FRAME_EVERY;
  }
  return out;
}
