// Simulation d'une manche. Pur, déterministe : (seed, plans, équipements) → résultat (+ replay).
// Les « réflexes » (trajets, vue, réaction, tir) sont identiques pour les dix joueurs.
import { POINTS, SITES, findPath, clearLine, tile, walkable, nearestPoint } from './map.js';
import { rng } from './rng.js';
import * as R from './rules.js';

const ATT = 'attaque', DEF = 'defense';
const SITE_OFFSETS = [[0, 0], [-2, 1.5], [2, -1.5], [-2.5, -1.5], [2, 1.5]];
const TEMPO = { rush: 6, normal: 28, lent: 48 };
const WATCH = {
  [DEF]: ['entree_long_a', 'entree_court_a', 'long_a', 'court_a', 'milieu', 'milieu_bas', 'court_b', 'entree_court_b', 'entree_tunnel_b', 'tunnel_b', 'site_a', 'site_b'],
  [ATT]: ['site_a', 'site_b', 'fond_a', 'fond_b', 'porte_a', 'porte_b', 'milieu_haut', 'milieu', 'court_a', 'court_b'],
};

const dist = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

function sitePos(site, i) {
  const p = POINTS[SITES[site].point];
  const [ox, oy] = SITE_OFFSETS[i % SITE_OFFSETS.length];
  const x = p.x + ox, y = p.y + oy;
  return walkable(Math.floor(x), Math.floor(y)) ? { x, y } : { x: p.x, y: p.y };
}

function segCircle(x0, y0, x1, y1, cx, cy, r) {
  const dx = x1 - x0, dy = y1 - y0;
  const l2 = dx * dx + dy * dy || 1e-9;
  let t = ((cx - x0) * dx + (cy - y0) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  const px = x0 + t * dx - cx, py = y0 + t * dy - cy;
  return px * px + py * py < r * r;
}

export function simulateRound({ seed, attack, defense, record = false }) {
  const rand = rng(seed);
  const T = R.TICK;
  const agents = [];
  const mk = (team, i, side) => {
    const plan = side.plan.joueurs[i];
    const lo = side.loadouts[i];
    const spawnY = team === ATT ? 35 + (i % 2) : 3 + (i % 2);
    agents.push({
      id: agents.length, team, slot: i, name: side.names?.[i] || `${team}-${i + 1}`,
      x: 26 + i * 2 + 0.5, y: spawnY + 0.5, fx: 0, fy: team === ATT ? -1 : 1,
      hp: 100, alive: true, arme: lo.arme, armure: !!lo.armure, fumi: !!lo.fumigene,
      fumiCible: plan.fumigene || null, posture: plan.posture || 'prudent',
      route: plan.trajet.slice(), routeIdx: 0, path: null, pathIdx: 0, goalKey: null,
      target: -1, react: 0, cool: 0, moved: false, holdFace: null,
      kills: 0, degats: 0, mortT: null, mortA: null, tueur: null,
    });
  };
  for (let i = 0; i < 5; i++) mk(ATT, i, attack);
  for (let i = 0; i < 5; i++) mk(DEF, i, defense);
  const att = agents.filter((a) => a.team === ATT);
  const def = agents.filter((a) => a.team === DEF);
  const site = attack.plan.site;
  const tempo = TEMPO[attack.plan.tempo] ?? TEMPO.normal;
  const rotThreshold = defense.plan.rotation === 'rapide' ? 1 : 3;

  const beacon = { state: 'portee', carrier: att[attack.plan.porteur ?? 0].id, x: 0, y: 0, timer: 0, progress: 0, site: null, plantT: null, by: null };
  const smokes = [];
  const known = { [ATT]: new Map(), [DEF]: new Map() };
  const events = [];
  const frames = [];
  let executing = false, executeT = null, rotateTo = null, defSmoked = false, firstContact = null;
  let t = 0, winner = null, raison = null;

  const visible = (a, b) => {
    const d = dist(a, b);
    if (d > R.VIEW_RANGE) return false;
    if (d > R.HEAR_RANGE) {
      const dot = ((b.x - a.x) * a.fx + (b.y - a.y) * a.fy) / (d || 1);
      if (dot < R.FOV_COS) return false;
    }
    if (!clearLine(a.x, a.y, b.x, b.y)) return false;
    for (const s of smokes) if (s.on && segCircle(a.x, a.y, b.x, b.y, s.x, s.y, R.SMOKE_RADIUS)) return false;
    return true;
  };

  const goTo = (a, key, x, y) => {
    if (a.goalKey !== key) {
      a.goalKey = key;
      a.path = findPath(a.x, a.y, x, y);
      a.pathIdx = 0;
      a.goalX = x; a.goalY = y;
    }
  };
  const arrived = (a) => !a.path || a.pathIdx >= a.path.length;

  const face = (a, x, y) => {
    const dx = x - a.x, dy = y - a.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d > 0.01) { a.fx = dx / d; a.fy = dy / d; }
  };
  const pickHoldFace = (a) => {
    let best = null, bd = Infinity;
    for (const k of WATCH[a.team]) {
      const p = POINTS[k];
      const d = dist(a, p);
      if (d < 3 || d > R.VIEW_RANGE || !clearLine(a.x, a.y, p.x, p.y)) continue;
      if (d < bd) { bd = d; best = p; }
    }
    return best || POINTS[a.team === DEF ? 'spawn_attaque' : 'spawn_defense'];
  };

  const throwSmoke = (a) => {
    if (!a.alive || !a.fumi || !a.fumiCible || !POINTS[a.fumiCible]) return;
    a.fumi = false;
    const p = POINTS[a.fumiCible];
    smokes.push({ x: p.x, y: p.y, start: t + 1, end: t + 1 + R.SMOKE_TIME, on: false, by: a.id });
    events.push({ t: +t.toFixed(1), type: 'fumigene', by: a.id, x: p.x, y: p.y, point: a.fumiCible });
  };

  const kill = (victim, killer) => {
    victim.alive = false; victim.hp = 0;
    victim.mortT = +t.toFixed(1); victim.mortA = nearestPoint(victim.x, victim.y); victim.tueur = killer.id;
    killer.kills++;
    events.push({ t: victim.mortT, type: 'elimination', killer: killer.id, victim: victim.id, arme: killer.arme, lieu: victim.mortA });
    if (beacon.state === 'portee' && beacon.carrier === victim.id) {
      beacon.state = 'tombee'; beacon.x = victim.x; beacon.y = victim.y; beacon.carrier = -1;
      events.push({ t: victim.mortT, type: 'balise_tombee', x: victim.x, y: victim.y });
    }
  };

  const snapshot = () => {
    frames.push({
      t: +t.toFixed(1),
      a: agents.map((a) => [Math.round(a.x * 10), Math.round(a.y * 10), Math.round(Math.atan2(a.fy, a.fx) * 100), a.hp, (a.alive ? 1 : 0) | (beacon.carrier === a.id && beacon.state === 'portee' ? 2 : 0) | (a.action === 'pose' ? 4 : 0) | (a.action === 'desamorce' ? 8 : 0)]),
      b: beacon.state === 'portee' ? null : [Math.round(beacon.x * 10), Math.round(beacon.y * 10), beacon.state, +beacon.progress.toFixed(2), +beacon.timer.toFixed(1)],
      s: smokes.filter((s) => s.on).map((s) => [s.x, s.y]),
    });
  };

  const maxTicks = Math.round((R.ROUND_TIME + R.BEACON_TIME + 5) / T);
  for (let tick = 0; tick < maxTicks && !winner; tick++) {
    t = tick * T;
    for (const s of smokes) s.on = t >= s.start && t < s.end;

    // 1. Vision et partage d'infos dans l'équipe
    const seen = new Map();
    for (const a of agents) {
      if (!a.alive) continue;
      const list = [];
      for (const b of agents) if (b.alive && b.team !== a.team && visible(a, b)) list.push(b);
      seen.set(a.id, list);
      for (const b of list) {
        known[a.team].set(b.id, { x: b.x, y: b.y, t });
        if (!firstContact) { firstContact = { t: +t.toFixed(1), lieu: nearestPoint(b.x, b.y) }; events.push({ t: firstContact.t, type: 'premier_contact', lieu: firstContact.lieu }); }
      }
    }
    const fresh = (team, age) => [...known[team].entries()].filter(([id, k]) => agents[id].alive && t - k.t <= age).map(([id, k]) => ({ id, ...k }));

    // 2. Décisions d'équipe
    if (!executing && beacon.state !== 'posee' && (t >= tempo || att.filter((a) => !a.alive).length >= 2 || t >= R.ROUND_TIME - 28)) {
      executing = true; executeT = +t.toFixed(1);
      events.push({ t: executeT, type: 'execution', site });
      for (const a of att) if (a.posture !== 'lurk') throwSmoke(a);
    }
    if (!defSmoked && fresh(DEF, 0.01).length) {
      defSmoked = true;
      for (const a of def) throwSmoke(a);
    }
    if (!rotateTo && beacon.state !== 'posee') {
      const kn = fresh(DEF, 2);
      for (const s of ['A', 'B']) {
        const sp = POINTS[SITES[s].point];
        if (kn.filter((k) => dist(k, sp) < 10).length >= rotThreshold) { rotateTo = s; events.push({ t: +t.toFixed(1), type: 'rotation', site: s }); break; }
      }
    }

    // 3. Décision individuelle et déplacement
    for (const a of agents) {
      a.moved = false; a.action = null;
      if (!a.alive) continue;
      a.cool -= T;
      const vis = seen.get(a.id);
      if (vis.length) {
        let tgt = vis.find((b) => b.id === a.target);
        if (!tgt) {
          tgt = vis.reduce((m, b) => (dist(a, b) < dist(a, m) ? b : m));
          a.target = tgt.id;
          a.react = R.REACTION_MIN + rand() * R.REACTION_SPREAD;
        }
        face(a, tgt.x, tgt.y);
        a.react -= T;
        if (a.posture !== 'agressif') continue; // on s'arrête pour tirer
      } else {
        a.target = -1;
      }

      // objectif courant
      let goal = null;
      if (a.team === ATT) {
        if (beacon.state === 'posee') {
          const p = sitePos(beacon.site, a.slot); goal = { k: 'garde', ...p };
        } else if (beacon.state === 'tombee' && executing && a.posture !== 'lurk') {
          const others = att.filter((o) => o.alive && o.posture !== 'lurk');
          const nearest = others.reduce((m, o) => (dist(o, beacon) < dist(m, beacon) ? o : m), others[0]);
          if (nearest === a) {
            goal = { k: 'ramasse', x: beacon.x, y: beacon.y };
            if (dist(a, beacon) < 0.8) { beacon.state = 'portee'; beacon.carrier = a.id; events.push({ t: +t.toFixed(1), type: 'balise_ramassee', by: a.id }); }
          }
        }
        if (!goal && executing && a.posture !== 'lurk') {
          if (beacon.state === 'portee' && beacon.carrier === a.id) {
            goal = { k: 'pose', ...POINTS[SITES[site].point] };
            if (tile(a.x, a.y) === SITES[site].zone && !vis.length) {
              a.action = 'pose';
              beacon.progress += T;
              if (beacon.progress >= R.PLANT_TIME) {
                Object.assign(beacon, { state: 'posee', x: a.x, y: a.y, site, timer: R.BEACON_TIME, progress: 0, plantT: +t.toFixed(1), by: a.id, carrier: -1 });
                events.push({ t: beacon.plantT, type: 'pose', by: a.id, site });
                rotateTo = site;
              }
              continue;
            } else if (!vis.length) beacon.progress = 0;
          } else goal = { k: 'site' + a.slot, ...sitePos(site, a.slot) };
        }
      } else {
        if (beacon.state === 'posee') {
          goal = { k: 'balise', x: beacon.x, y: beacon.y };
          if (dist(a, beacon) < 1 && !vis.length) {
            a.action = 'desamorce';
            beacon.defuser = beacon.defuser ?? a.id;
            if (beacon.defuser === a.id) {
              beacon.progress += T;
              if (beacon.progress >= R.DEFUSE_TIME) { beacon.state = 'desamorcee'; events.push({ t: +t.toFixed(1), type: 'desamorcage', by: a.id }); winner = DEF; raison = 'balise désamorcée'; }
            }
            continue;
          }
          if (beacon.defuser === a.id) { beacon.defuser = null; beacon.progress = 0; }
        } else if (rotateTo && a.posture !== 'ancre') {
          goal = { k: 'rot' + rotateTo, ...sitePos(rotateTo, a.slot + 1) };
        } else if (a.posture === 'agressif') {
          const k = fresh(DEF, 3).filter((e) => dist(a, e) < 14).sort((m, n) => dist(a, m) - dist(a, n))[0];
          if (k) goal = { k: 'chasse' + k.id + Math.floor(t), x: k.x, y: k.y };
        }
      }
      if (!goal && a.routeIdx < a.route.length) {
        const key = a.route[a.routeIdx];
        const p = POINTS[key];
        goal = { k: 'route' + a.routeIdx, ...p };
        if (dist(a, p) < 0.7) { a.routeIdx++; continue; }
      }
      if (vis.length && a.posture === 'agressif' && goal && goal.k.startsWith('route')) continue;
      if (!goal) {
        if (!a.holdFace) a.holdFace = pickHoldFace(a);
        const threat = fresh(a.team, 3).filter((k) => dist(a, k) < R.VIEW_RANGE && clearLine(a.x, a.y, k.x, k.y))[0];
        if (!vis.length) face(a, ...(threat ? [threat.x, threat.y] : [a.holdFace.x, a.holdFace.y]));
        continue;
      }
      a.holdFace = null;
      goTo(a, goal.k, goal.x, goal.y);
      // avancer
      let step = R.SPEED * (R.WEAPONS[a.arme]?.vitesse ?? 1) * T;
      while (step > 0 && a.path && a.pathIdx < a.path.length) {
        const n = a.pathIdx === a.path.length - 1 ? { x: a.goalX, y: a.goalY } : a.path[a.pathIdx];
        const d = dist(a, n);
        if (d <= step) { a.x = n.x; a.y = n.y; a.pathIdx++; step -= d; } else {
          a.x += ((n.x - a.x) / d) * step; a.y += ((n.y - a.y) / d) * step; step = 0;
          if (!vis.length) face(a, n.x, n.y);
        }
        a.moved = true;
      }
      if (arrived(a) && goal.k.startsWith('route')) a.routeIdx++;
    }

    // 4. Tirs simultanés
    const hits = [];
    for (const a of agents) {
      if (!a.alive || a.target < 0 || a.react > 0 || a.cool > 0) continue;
      const b = agents[a.target];
      if (!b.alive) continue;
      const w = R.WEAPONS[a.arme] || R.WEAPONS.ronce;
      const d = dist(a, b);
      let p = w.precision * (1 - Math.min(0.85, w.chute * d));
      if (a.moved) p *= w.mobile;
      if (b.moved) p *= 0.9;
      a.cool = w.cadence;
      const touche = rand() < p;
      let dmg = 0;
      if (touche) {
        const tete = rand() < w.tete;
        dmg = Math.round(tete ? w.degats * 2.6 : w.degats * (b.armure ? R.ARMOR_FACTOR : 1));
        hits.push([a, b, dmg]);
      }
      if (record) events.push({ t: +t.toFixed(1), type: 'tir', from: a.id, to: b.id, touche });
    }
    for (const [a, b, dmg] of hits) {
      if (!b.alive && b.hp <= 0 && b.mortT !== null) continue;
      b.hp -= dmg; a.degats += dmg;
    }
    for (const [a, b] of hits) if (b.alive && b.hp <= 0) kill(b, a);

    // 5. Balise et fin de manche
    if (beacon.state === 'posee') {
      beacon.timer -= T;
      if (beacon.timer <= 0 && !winner) { beacon.state = 'explosee'; winner = ATT; raison = 'la balise a émis jusqu\'au bout'; events.push({ t: +t.toFixed(1), type: 'explosion' }); }
      if (beacon.defuser !== undefined && beacon.defuser !== null && !def.find((d) => d.id === beacon.defuser && d.alive && d.action === 'desamorce')) { beacon.defuser = null; beacon.progress = 0; }
    }
    if (!winner) {
      const attAlive = att.some((a) => a.alive), defAlive = def.some((a) => a.alive);
      if (!defAlive) { winner = ATT; raison = 'défenseurs éliminés'; }
      else if (!attAlive && beacon.state !== 'posee') { winner = DEF; raison = 'attaquants éliminés'; }
      else if (beacon.state !== 'posee' && t >= R.ROUND_TIME) { winner = DEF; raison = 'temps écoulé sans pose'; }
    }
    if (record && (tick % 2 === 0 || winner)) snapshot();
  }
  if (!winner) { winner = DEF; raison = 'temps écoulé'; }

  return {
    vainqueur: winner,
    raison,
    duree: +t.toFixed(1),
    site_vise: site,
    execution: executeT,
    rotation_defense: rotateTo,
    premier_contact: firstContact,
    pose: beacon.plantT !== null ? { t: beacon.plantT, site: beacon.site, par: beacon.by } : null,
    joueurs: agents.map((a) => ({ id: a.id, camp: a.team, slot: a.slot, nom: a.name, arme: a.arme, armure: a.armure, survivant: a.alive, pv: Math.max(0, a.hp), eliminations: a.kills, degats: a.degats, mort: a.alive ? null : { t: a.mortT, lieu: a.mortA, par: a.tueur } })),
    evenements: record ? events : events.filter((e) => e.type !== 'tir'),
    ...(record && { frames }),
  };
}
