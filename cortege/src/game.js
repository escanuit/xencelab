// Une partie de Cortège : 6 cerveaux, réserve commune, tours simultanés, combats appariés.
// Tout est déterministe : même seed + mêmes cerveaux = même partie.
import { rng, hashSeed } from './rng.js';
import { UNITS, METIERS, RANG_MULT, countAffinities, activeBonuses } from './units.js';
import { evalCondition } from './brain.js';
import { simulateCombat, COLS } from './combat.js';
import * as R from './rules.js';

const RANG_COPIES = [0, 1, 3, 9];
const NOMS_RANG = ['', '', 'verni', 'doré'];

// ---------- Réserve et boutique ----------
function newPool() {
  const pool = {};
  for (const u of Object.values(UNITS)) pool[u.id] = R.RESERVE[u.cout];
  return pool;
}
function drawShop(g, p, rand) {
  // les automates non achetés retournent dans la réserve
  for (const id of p.boutique) if (id) g.pool[id]++;
  const odds = R.CHANCES[p.niveau];
  p.boutique = [];
  for (let i = 0; i < R.BOUTIQUE; i++) {
    let r = rand() * 100, tier = 1;
    for (let k = 0; k < 5; k++) { if (r < odds[k]) { tier = k + 1; break; } r -= odds[k]; }
    let cands = Object.values(UNITS).filter((u) => u.cout === tier && g.pool[u.id] > 0);
    while (!cands.length && tier > 1) { tier--; cands = Object.values(UNITS).filter((u) => u.cout === tier && g.pool[u.id] > 0); }
    if (!cands.length) { p.boutique.push(null); continue; }
    const total = cands.reduce((a, u) => a + g.pool[u.id], 0);
    let x = rand() * total, pick = cands[0];
    for (const u of cands) { if (x < g.pool[u.id]) { pick = u; break; } x -= g.pool[u.id]; }
    g.pool[pick.id]--;
    p.boutique.push(pick.id);
  }
}

// ---------- Possessions ----------
const owned = (p) => p.unites; // [{id, rang}]
const copies = (p, id) => owned(p).filter((u) => u.id === id).reduce((a, u) => a + RANG_COPIES[u.rang], 0);
const capacity = (p) => p.niveau + R.BANC;

function mergeAll(p, log) {
  let changed = true;
  while (changed) {
    changed = false;
    for (const r of [1, 2]) {
      const groups = {};
      for (const u of owned(p)) if (u.rang === r) (groups[u.id] ||= []).push(u);
      for (const [id, list] of Object.entries(groups)) {
        if (list.length >= 3) {
          const keep = list.slice(0, 3);
          p.unites = owned(p).filter((u) => !keep.includes(u));
          p.unites.push({ id, rang: r + 1 });
          log(`fusion : ${UNITS[id].nom} ${NOMS_RANG[r + 1]}`, r + 1 === 3 ? 'dore' : 'fusion');
          changed = true;
        }
      }
    }
  }
}
const completesTrio = (p, id) => owned(p).filter((u) => u.id === id && u.rang === 1).length >= 2;

// ---------- Valeur d'un automate pour un cerveau ----------
function planOf(p) { return (p.planB && p.cerveau.long.planB) || p.cerveau.long.planA || {}; }
function planScore(p, id) {
  const u = UNITS[id], plan = planOf(p);
  return (plan[u.matiere] ? 1 : 0) + (plan[u.metier] ? 1 : 0);
}
function value(p, id, rang = 1) {
  const u = UNITS[id];
  return u.cout * RANG_MULT[rang] * 2 + planScore(p, id) * 5 + (p.cerveau.long.favoris.includes(id) ? 4 : 0) + Math.min(copies(p, id), 8) * 0.6;
}

// Plateau : les meilleurs automates, en évitant les doublons qui n'ajoutent pas d'affinité
function chooseBoard(p) {
  const list = owned(p).map((u, i) => ({ ...u, i, v: value(p, u.id, u.rang) })).sort((a, b) => b.v - a.v || a.i - b.i);
  const chosen = [], seen = new Set();
  for (const u of list) if (chosen.length < p.niveau && !seen.has(u.id)) { chosen.push(u); seen.add(u.id); }
  for (const u of list) if (chosen.length < p.niveau && !chosen.includes(u)) chosen.push(u);
  return chosen;
}

const COL_ORDER = [3, 2, 4, 1, 5, 0, 6];
const FLANC_ORDER = [0, 6, 1, 5, 2, 4, 3];
function placeBoard(p, chosen) {
  const rows = [[], [], []];
  const used = rows.map(() => new Set());
  const out = [];
  const pref = (u) => {
    const met = UNITS[u.id].metier;
    const o = p.cerveau.combat[met] || {};
    return { poste: o.poste || METIERS[met].poste, cible: o.cible || 'proche' };
  };
  const rowOf = { devant: 0, flanc: 0, milieu: 1, fond: 2 };
  // les plus forts d'abord pour qu'ils aient la place centrale
  for (const u of [...chosen].sort((a, b) => b.v - a.v)) {
    const { poste, cible } = pref(u);
    let row = rowOf[poste];
    const order = poste === 'flanc' ? FLANC_ORDER : COL_ORDER;
    let placed = false;
    for (let tries = 0; tries < 3 && !placed; tries++) {
      const rr = [row, row + 1, row - 1, row + 2, row - 2].filter((r) => r >= 0 && r < 3)[tries] ?? row;
      for (const c of order) if (!used[rr].has(c)) { used[rr].add(c); out.push({ id: u.id, rang: u.rang, x: c, row: rr, cible }); placed = true; break; }
    }
  }
  void rows;
  return out;
}

// ---------- Le pilote : lit le cerveau et joue un tour ----------
function pilotTurn(g, p, rand) {
  const log = (txt, type = 'info') => p.journal.push({ t: txt, type });
  const br = p.cerveau;
  const others = g.joueurs.filter((o) => o !== p && o.pv > 0);
  const ctx = {
    v: (name) => {
      switch (name) {
        case 'tour': return g.tour;
        case 'pv': return p.pv;
        case 'eclats': return p.eclats;
        case 'niveau': return p.niveau;
        case 'serie_victoires': return p.serie > 0 ? p.serie : 0;
        case 'serie_defaites': return p.serie < 0 ? -p.serie : 0;
        case 'rang': return 1 + others.filter((o) => o.pv > p.pv).length;
        case 'vivants': return others.length + 1;
        case 'places_libres': return Math.max(0, p.niveau - Math.min(p.niveau, owned(p).length));
        case 'banc': return Math.max(0, owned(p).length - p.niveau);
        case 'fusion_possible': return p.boutique.some((id) => id && completesTrio(p, id)) ? 1 : 0;
        case 'boutique_plan': return p.boutique.some((id) => id && planScore(p, id) > 0) ? 1 : 0;
        case 'plan_b': return p.planB ? 1 : 0;
        case 'toujours': return 1;
      }
      return 0;
    },
    fn: (f, arg) => {
      switch (f) {
        case 'affinite': return countAffinities(owned(p).map((u) => u.id))[arg] || 0;
        case 'bonus': return activeBonuses(chooseBoard(p).map((u) => u.id))[arg] || 0;
        case 'rivaux': return others.filter((o) => (countAffinities((o.dernierPlateau || []).map((u) => u.id))[arg] || 0) >= 2).length;
        case 'copies': return copies(p, arg);
        case 'boutique': return p.boutique.includes(arg) ? 1 : 0;
        case 'reserve': return g.pool[arg];
      }
      return 0;
    },
  };
  const test = (cond) => { try { return evalCondition(cond, ctx); } catch { return false; } };

  // Long terme : bascule vers le plan B
  if (!p.planB && br.long.planB && br.long.bascule && test(br.long.bascule)) {
    p.planB = true;
    log(`bascule sur le plan B : ${Object.keys(br.long.planB).join(' + ')}`, 'pivot');
  }
  // Moyen terme : phase en cours
  const ph = br.phases.find((x) => test(x.cond)) || { nom: 'défaut', epargne: 0, relances: 2 };
  const label = ph.label || ph.nom;
  if (p.phase !== label) { if (p.phase) log(`nouvelle phase : ${label}`, 'phase'); p.phase = label; }
  let epargne = ph.epargne, relances = 0, budgetActions = 40;
  const canSpend = (cost) => p.eclats - cost >= epargne;

  const buy = (id, why) => {
    const u = UNITS[id];
    const slot = p.boutique.indexOf(id);
    if (slot < 0) return false;
    if (p.eclats < u.cout || !canSpend(u.cout)) return false;
    if (owned(p).length >= capacity(p) && !completesTrio(p, id)) return false;
    p.eclats -= u.cout;
    p.boutique[slot] = null;
    p.unites.push({ id, rang: 1 });
    log(`achète ${u.nom}${why ? ' (' + why + ')' : ''}`, 'achat');
    mergeAll(p, log);
    return true;
  };
  const sell = (u) => {
    const i = p.unites.indexOf(u);
    if (i < 0) return;
    p.unites.splice(i, 1);
    const n = RANG_COPIES[u.rang];
    g.pool[u.id] += n;
    p.eclats += UNITS[u.id].cout * n - (u.rang > 1 ? 1 : 0);
    log(`vend ${UNITS[u.id].nom}${u.rang > 1 ? ' ' + NOMS_RANG[u.rang] : ''}`, 'vente');
  };
  const reroll = () => {
    if (relances >= ph.relances || !canSpend(R.PRIX.relance)) return false;
    p.eclats -= R.PRIX.relance; relances++;
    drawShop(g, p, rand);
    p.stats.relances++;
    return true;
  };
  const buyXp = () => {
    if (p.niveau >= R.NIVEAU_MAX || !canSpend(R.PRIX.xp)) return false;
    p.eclats -= R.PRIX.xp; p.xp += R.PRIX.xp_gain;
    levelUp(p, log);
    return true;
  };
  const shopByValue = () => p.boutique.filter(Boolean).sort((a, b) => value(p, b) - value(p, a));

  const run = (act) => {
    switch (act.a) {
      case 'acheter': {
        if (act.quoi === 'fusion') for (const id of [...p.boutique]) { if (id && completesTrio(p, id)) buy(id, 'fusion'); }
        else if (act.quoi === 'plan') for (const id of shopByValue()) { if (planScore(p, id) > 0) buy(id, 'plan'); }
        else if (act.quoi === 'meilleur') { const id = shopByValue()[0]; if (id) buy(id); }
        else if (act.quoi === 'tout') for (const id of [...p.boutique].filter(Boolean).sort((a, b) => UNITS[b].cout - UNITS[a].cout)) buy(id);
        else buy(act.u);
        return;
      }
      case 'vendre': {
        if (act.quoi === 'inutile') {
          const keep = new Set(chooseBoard(p).map((b) => b.i));
          const snapshot = [...owned(p)];
          snapshot.forEach((u, i) => { if (!keep.has(i) && planScore(p, u.id) === 0 && copies(p, u.id) < 2) sell(u); });
        } else {
          const u = owned(p).filter((x) => x.id === act.u).sort((a, b) => a.rang - b.rang)[0];
          if (u) sell(u);
        }
        return;
      }
      case 'relancer': reroll(); return;
      case 'chasse': {
        const want = (id) => id && (act.quoi === 'plan' ? planScore(p, id) > 0 : id === act.u);
        for (let k = 0; k < 30; k++) {
          const found = p.boutique.filter(want);
          let bought = false;
          for (const id of found) bought = buy(id, 'chasse') || bought;
          if (found.length && !bought) return; // trouvé mais pas les moyens
          if (act.quoi === 'unite' && bought) return;
          if (!reroll()) return;
        }
        return;
      }
      case 'xp': {
        if (act.jusqua) { while (p.niveau < act.jusqua && buyXp()); } else buyXp();
        return;
      }
      case 'garder': p.garde = true; log('garde sa boutique', 'info'); return;
      case 'planb': if (!p.planB && br.long.planB) { p.planB = true; log(`bascule sur le plan B : ${Object.keys(br.long.planB).join(' + ')}`, 'pivot'); } return;
    }
  };

  // Court terme : réflexes de la phase, puis réflexes communs
  const rules = [...(br.regles[ph.nom] || []), ...(br.regles['*'] || [])];
  outer: for (const rule of rules) {
    if (rule.cond && !test(rule.cond)) continue;
    p.declenches[rule.ligne] = (p.declenches[rule.ligne] || 0) + 1;
    for (const act of rule.actions) {
      if (act.a === 'stop') break outer;
      if (--budgetActions < 0) break outer;
      run(act);
    }
  }
  // Long terme : courbe de niveau
  const cible = [...br.long.niveau].reverse().find(([t]) => g.tour >= t)?.[1];
  if (cible) while (p.niveau < cible && buyXp());
  // Places vides : on complète avec le meilleur achat possible
  while (owned(p).length < p.niveau) {
    const id = shopByValue().find((x) => UNITS[x].cout <= p.eclats && canSpend(UNITS[x].cout));
    if (!id || !buy(id, 'place libre')) break;
  }
  // Banc plein : on vend le moins utile
  while (owned(p).length > capacity(p)) {
    const u = [...owned(p)].sort((a, b) => value(p, a.id, a.rang) - value(p, b.id, b.rang))[0];
    sell(u);
  }
  const board = placeBoard(p, chooseBoard(p));
  return board;
}

function levelUp(p, log) {
  while (p.niveau < R.NIVEAU_MAX && p.xp >= R.XP_SUIVANT[p.niveau]) {
    p.xp -= R.XP_SUIVANT[p.niveau];
    p.niveau++;
    log(`passe niveau ${p.niveau}`, 'niveau');
  }
  if (p.niveau >= R.NIVEAU_MAX) p.xp = 0;
}

// ---------- Partie ----------
export function newGame({ id, seed, joueurs }) {
  if (joueurs.length !== R.LOBBY) throw new Error(`Une partie se joue à ${R.LOBBY}.`);
  return {
    id, seed: seed >>> 0, cree: Date.now(), statut: 'nouvelle',
    joueurs: joueurs.map((j, i) => ({ i, nom: j.nom, auteur: j.auteur || null, cerveauId: j.cerveauId || null, version: j.version || null, md: j.md, couleur: i })),
  };
}

// Joue toute la partie d'un coup. `cerveaux` : liste de cerveaux déjà analysés (parseBrain().brain).
export function runGame(meta, cerveaux) {
  const g = { tour: 0, pool: newPool(), joueurs: [] };
  g.joueurs = meta.joueurs.map((j, i) => ({
    i, nom: j.nom, cerveau: cerveaux[i], pv: R.PV_DEPART, eclats: 0, niveau: 2, xp: 0,
    unites: [], boutique: [], garde: false, planB: false, phase: null, serie: 0,
    journal: [], declenches: {}, dernierPlateau: [], elimineAu: null, adversaires: [],
    stats: { relances: 0, victoires: 0, defaites: 0 },
  }));
  const tours = [];
  const elimOrder = [];
  while (g.tour < R.MAX_TOURS && g.joueurs.filter((p) => p.pv > 0).length > 1) {
    g.tour++;
    const vivants = g.joueurs.filter((p) => p.pv > 0);
    const rec = { n: g.tour, joueurs: [], combats: [] };
    // ordre de passage tournant (la réserve est commune)
    const rOrder = rng(hashSeed(meta.seed, 'ordre', g.tour));
    const order = [...vivants];
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rOrder() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const boards = {};
    for (const p of order) {
      p.journal = [];
      const rand = rng(hashSeed(meta.seed, 'joueur', p.i, g.tour));
      // revenus
      if (g.tour === 1) p.eclats = R.ECO.depart;
      else {
        const interet = Math.min(R.ECO.interet_max, Math.floor(p.eclats / R.ECO.interet_par));
        p.eclats += R.ECO.base + interet + R.serieBonus(Math.abs(p.serie));
        p.xp += R.ECO.xp_passive; levelUp(p, (t, type) => p.journal.push({ t, type }));
      }
      if (!p.garde || !p.boutique.length) drawShop(g, p, rand);
      p.garde = false;
      const pvAvant = p.pv;
      const eclatsAvant = p.eclats;
      boards[p.i] = pilotTurn(g, p, rand);
      rec.joueurs[p.i] = {
        pv: pvAvant, eclats_debut: eclatsAvant, eclats: p.eclats, niveau: p.niveau, phase: p.phase, plan_b: p.planB,
        plateau: boards[p.i], banc: Math.max(0, p.unites.length - boards[p.i].length),
        bonus: activeBonuses(boards[p.i].map((u) => u.id)), journal: p.journal.slice(0, 40),
      };
    }
    // appariements : au hasard, en évitant l'adversaire du tour précédent
    const rPair = rng(hashSeed(meta.seed, 'paires', g.tour));
    let pool = [...vivants].sort((a, b) => a.i - b.i);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rPair() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const pairs = [];
    while (pool.length >= 2) {
      const a = pool.shift();
      let k = pool.findIndex((b) => a.adversaires.at(-1) !== b.i);
      if (k < 0) k = 0;
      const b = pool.splice(k, 1)[0];
      pairs.push([a, b]);
    }
    if (pool.length === 1) {
      // nombre impair : le dernier affronte un fantôme (le plateau d'un autre joueur)
      const a = pool[0];
      const ghosts = [...elimOrder.map((i) => g.joueurs[i]), ...vivants.filter((o) => o !== a)];
      const ghost = ghosts[Math.floor(rPair() * ghosts.length)];
      pairs.push([a, ghost, true]);
    }
    for (const [a, b, fantome] of pairs) {
      const seed = hashSeed(meta.seed, 'combat', g.tour, a.i, b.i);
      const bb = fantome ? (boards[b.i] || b.dernierPlateau) : boards[b.i];
      const res = simulateCombat({ seed, boards: [boards[a.i], bb] });
      const c = { a: a.i, b: b.i, fantome: !!fantome, seed, vainqueur: res.vainqueur === -1 ? null : res.vainqueur === 0 ? a.i : b.i, survivants: res.survivants, duree: res.duree, degats: {} };
      const lose = (p, surv) => {
        const d = R.degatsDefaite(g.tour, surv);
        p.pv = Math.max(0, p.pv - d); c.degats[p.i] = d;
        p.serie = p.serie < 0 ? p.serie - 1 : -1; p.stats.defaites++;
      };
      const win = (p) => { p.serie = p.serie > 0 ? p.serie + 1 : 1; p.stats.victoires++; };
      if (res.vainqueur === 0) { win(a); if (!fantome) lose(b, res.survivants[0]); }
      else if (res.vainqueur === 1) { lose(a, res.survivants[1]); if (!fantome) win(b); }
      else { lose(a, 0); if (!fantome) lose(b, 0); }
      a.adversaires.push(b.i); if (!fantome) b.adversaires.push(a.i);
      rec.combats.push(c);
    }
    for (const p of vivants) {
      p.dernierPlateau = boards[p.i];
      rec.joueurs[p.i].pv_apres = p.pv;
    }
    const morts = vivants.filter((p) => p.pv <= 0).sort((x, y) => (rec.joueurs[x.i].pv - rec.joueurs[y.i].pv));
    for (const p of morts) { p.elimineAu = g.tour; elimOrder.push(p.i); }
    rec.elimines = morts.map((p) => p.i);
    tours.push(rec);
  }
  // classement : le dernier debout, puis par ordre d'élimination inverse (à égalité, plus de PV)
  const vivants = g.joueurs.filter((p) => p.pv > 0).sort((a, b) => b.pv - a.pv);
  const classement = [...vivants.map((p) => p.i), ...[...elimOrder].reverse()];
  return {
    tours, classement,
    joueurs: g.joueurs.map((p) => ({ i: p.i, place: classement.indexOf(p.i) + 1, pv: p.pv, elimine_au: p.elimineAu, niveau: p.niveau, plan_b: p.planB, declenches: p.declenches, stats: p.stats })),
  };
}

// Combat d'un tour, recalculé image par image pour le replay
export function replayCombat(result, tour, k) {
  const t = result.tours[tour - 1];
  const c = t && t.combats[k];
  if (!c) return null;
  const ba = t.joueurs[c.a].plateau;
  const bb = c.fantome ? (t.joueurs[c.b]?.plateau || findLastBoard(result, c.b, tour)) : t.joueurs[c.b].plateau;
  return { ...simulateCombat({ seed: c.seed, boards: [ba, bb], record: true }), a: c.a, b: c.b, fantome: c.fantome };
}
function findLastBoard(result, i, tour) {
  for (let n = tour - 1; n >= 1; n--) { const j = result.tours[n - 1].joueurs[i]; if (j) return j.plateau; }
  return [];
}
export { COLS };
