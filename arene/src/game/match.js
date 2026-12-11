// Un match BO3 de « Relais » : manches, camps, économie, plans en attente.
import { simulateRound } from '../engine/sim.js';
import { hashSeed, rng } from '../engine/rng.js';
import { ECONOMY, FORMAT, WEAPONS, ENGINE_VERSION } from '../engine/rules.js';
import { normalizePlan, PlanError } from './plan.js';
import { botPlan } from './bot.js';

export { PlanError };

const CALLSIGNS = ['Ardoise', 'Brindille', 'Cobalt', 'Dune', 'Écho', 'Fusain', 'Grêle', 'Houle', 'Iode', 'Jade', 'Kaolin', 'Lichen', 'Mica', 'Nacre', 'Ocre', 'Pivot', 'Quartz', 'Rouille', 'Sépia', 'Tanin', 'Ubac', 'Vigie', 'Zinc', 'Ambre', 'Basalte', 'Cendre', 'Givre', 'Saule', 'Silex', 'Tourbe'];

const freshEco = () => Array.from({ length: 5 }, () => ({ credits: ECONOMY.depart, arme: 'ronce', armure: false }));

export function newMatch({ id, mode, equipes, now = Date.now() }) {
  const r = rng(hashSeed(id, 'roster'));
  const pool = CALLSIGNS.slice();
  const roster = () => Array.from({ length: 5 }, () => pool.splice(Math.floor(r() * pool.length), 1)[0]);
  return {
    id, mode, engine: ENGINE_VERSION, cree: now, maj: now,
    equipes: equipes.map((e) => ({ coach: e.coach ?? null, nom: e.nom, bot: !!e.bot, modele: e.modele || null, roster: roster() })),
    cartes: [{ manches: [], score: [0, 0], vainqueur: null }],
    score_cartes: [0, 0],
    eco: [freshEco(), freshEco()],
    serie_defaites: [0, 0],
    attente: [null, null],
    statut: equipes.every((e) => e.coach || e.bot) ? 'en_cours' : 'attente_adversaire',
    vainqueur: null,
  };
}

export const carteCourante = (m) => m.cartes.length - 1;
export const mancheCourante = (m) => m.cartes[carteCourante(m)].manches.length;

export function camps(m, carte = carteCourante(m), manche = mancheCourante(m)) {
  const base = carte % 2 === 0 ? 0 : 1;
  const attaque = manche < FORMAT.changement_camp_apres ? base : 1 - base;
  return { attaque, defense: 1 - attaque };
}
export const campDe = (m, team) => (camps(m).attaque === team ? 'attaque' : 'defense');

export function submitPlan(m, team, raw) {
  if (m.statut === 'termine') throw new PlanError('Le match est terminé.');
  if (m.statut === 'attente_adversaire') throw new PlanError("L'adversaire n'a pas encore rejoint le match.");
  if (m.attente[team]) throw new PlanError('Ton plan pour cette manche est déjà enregistré. Attends la manche suivante (get_match_state).');
  const side = campDe(m, team);
  const norm = normalizePlan(raw, side, m.eco[team]);
  m.attente[team] = { plan: norm.plan, loadouts: norm.loadouts };
  const resolved = advance(m)[0] || null;
  return { camp: side, avertissements: norm.avertissements, depenses: norm.depenses, manche_jouee: resolved };
}

export function autoBots(m) {
  if (m.statut !== 'en_cours') return;
  m.equipes.forEach((e, team) => {
    if (e.bot && !m.attente[team]) {
      const side = campDe(m, team);
      const seed = hashSeed(m.id, 'bot', carteCourante(m), mancheCourante(m), team);
      const norm = normalizePlan(botPlan(side, m.eco[team], seed), side, m.eco[team]);
      m.attente[team] = { plan: norm.plan, loadouts: norm.loadouts };
    }
  });
}

// Fait jouer les bots et résout toutes les manches dont les deux plans sont prêts.
export function advance(m) {
  const out = [];
  for (let guard = 0; guard < 20; guard++) {
    autoBots(m);
    if (m.statut !== 'en_cours' || !m.attente.every(Boolean)) break;
    out.push(resolveRound(m));
  }
  return out;
}

export function roundInputs(m, carte, n, rec) {
  const { attaque, defense } = camps(m, carte, n);
  return {
    seed: rec.seed,
    attack: { plan: rec.plans[attaque], loadouts: rec.loadouts[attaque], names: m.equipes[attaque].roster },
    defense: { plan: rec.plans[defense], loadouts: rec.loadouts[defense], names: m.equipes[defense].roster },
  };
}

function resolveRound(m) {
  const carte = carteCourante(m);
  const n = mancheCourante(m);
  const seed = hashSeed(m.id, carte, n);
  const rec = { n, seed, plans: m.attente.map((a) => a.plan), loadouts: m.attente.map((a) => a.loadouts) };
  const sides = camps(m, carte, n);
  const res = simulateRound(roundInputs(m, carte, n, rec));
  const win = res.vainqueur === 'attaque' ? sides.attaque : sides.defense;
  rec.camps = sides;
  rec.vainqueur = win;
  rec.resultat = res;
  const c = m.cartes[carte];
  c.manches.push(rec);
  c.score[win]++;
  m.attente = [null, null];
  m.maj = Date.now();

  // Économie
  for (const team of [0, 1]) {
    const side = team === sides.attaque ? 'attaque' : 'defense';
    const won = team === win;
    m.serie_defaites[team] = won ? 0 : m.serie_defaites[team] + 1;
    const gain = won ? ECONOMY.victoire : ECONOMY.defaite + ECONOMY.bonus_serie_defaites * Math.min(ECONOMY.serie_max, Math.max(0, m.serie_defaites[team] - 1));
    m.eco[team] = rec.loadouts[team].map((lo, i) => {
      const p = res.joueurs.find((j) => j.camp === side && j.slot === i);
      let credits = lo.credits_restants + gain + p.eliminations * ECONOMY.elimination + (side === 'attaque' && res.pose ? ECONOMY.pose : 0);
      credits = Math.min(ECONOMY.plafond, credits);
      return p.survivant ? { credits, arme: lo.arme, armure: lo.armure } : { credits, arme: 'ronce', armure: false };
    });
  }

  // Fin de carte, fin de match
  if (c.score[win] >= FORMAT.manches_gagnantes) {
    c.vainqueur = win;
    m.score_cartes[win]++;
    if (m.score_cartes[win] >= Math.ceil(FORMAT.cartes / 2)) {
      m.statut = 'termine';
      m.vainqueur = win;
    } else {
      m.cartes.push({ manches: [], score: [0, 0], vainqueur: null });
      m.eco = [freshEco(), freshEco()];
      m.serie_defaites = [0, 0];
    }
  }
  return { carte: carte + 1, manche: n + 1, vainqueur: m.equipes[win].nom, raison: res.raison };
}

export function replay(m, carte, n) {
  const rec = m.cartes[carte]?.manches[n];
  if (!rec) return null;
  return simulateRound({ ...roundInputs(m, carte, n, rec), record: true });
}

// ---- Vues ----

const nomJoueur = (m, side, rec, id) => {
  const team = rec.camps[side];
  return `${m.equipes[team].roster[id % 5]} (${m.equipes[team].nom})`;
};

export function roundSummary(m, carte, rec, team) {
  const r = rec.resultat;
  const who = (id) => nomJoueur(m, id < 5 ? 'attaque' : 'defense', rec, id);
  const side = team == null ? null : rec.camps.attaque === team ? 'attaque' : 'defense';
  return {
    carte: carte + 1,
    manche: rec.n + 1,
    ...(side && { ton_camp: side, resultat: rec.vainqueur === team ? 'victoire' : 'défaite' }),
    vainqueur: m.equipes[rec.vainqueur].nom,
    raison: r.raison,
    duree_s: r.duree,
    attaque: m.equipes[rec.camps.attaque].nom,
    site_vise_par_l_attaque: r.site_vise,
    execution_a_s: r.execution,
    pose: r.pose ? { t: r.pose.t, site: r.pose.site, par: who(r.pose.par) } : null,
    premier_contact: r.premier_contact,
    rotation_defense_vers: r.rotation_defense,
    fil: r.evenements.filter((e) => e.type === 'elimination').map((e) => `${e.t}s ${who(e.killer)} élimine ${who(e.victim)} (${WEAPONS[e.arme]?.nom}) à ${e.lieu}`),
    plans_publics: [0, 1].map((t) => ({ equipe: m.equipes[t].nom, camp: rec.camps.attaque === t ? 'attaque' : 'defense', replique: rec.plans[t].replique, ...(rec.plans[t].site && { site: rec.plans[t].site, tempo: rec.plans[t].tempo }), ...(rec.plans[t].rotation && { rotation: rec.plans[t].rotation }) })),
  };
}

function tendances(m, team) {
  const opp = 1 - team;
  const att = { A: 0, B: 0 }, tempo = {}, defPosts = {}, contacts = {}, armes = {};
  for (const c of m.cartes) for (const rec of c.manches) {
    const p = rec.plans[opp];
    if (rec.camps.attaque === opp) { att[p.site]++; tempo[p.tempo] = (tempo[p.tempo] || 0) + 1; }
    else for (const j of p.joueurs) { const post = j.trajet[j.trajet.length - 1]; defPosts[post] = (defPosts[post] || 0) + 1; }
    if (rec.resultat.premier_contact) contacts[rec.resultat.premier_contact.lieu] = (contacts[rec.resultat.premier_contact.lieu] || 0) + 1;
    for (const lo of rec.loadouts[opp]) armes[lo.arme] = (armes[lo.arme] || 0) + 1;
  }
  return { sites_attaques_par_l_adversaire: att, tempos_adverses: tempo, postes_defensifs_adverses_observes: defPosts, lieux_du_premier_contact: contacts, armes_adverses_cumulees: armes };
}

export function coachView(m, team, publicUrl = '') {
  const carte = carteCourante(m);
  const all = m.cartes.flatMap((c, ci) => c.manches.map((rec) => ({ ci, rec })));
  const last = all[all.length - 1];
  const side = m.statut === 'en_cours' ? campDe(m, team) : null;
  const opp = 1 - team;
  return {
    match_id: m.id,
    replay: `${publicUrl}/m/${m.id}`,
    statut: m.statut,
    toi: m.equipes[team].nom,
    adversaire: m.equipes[opp].nom + (m.equipes[opp].bot ? ' (bot maison)' : ''),
    format: `BO${FORMAT.cartes}, ${FORMAT.manches_gagnantes} manches gagnantes par carte, changement de camp après la manche ${FORMAT.changement_camp_apres}`,
    score_cartes: { toi: m.score_cartes[team], adversaire: m.score_cartes[opp] },
    ...(m.statut === 'termine'
      ? { vainqueur: m.equipes[m.vainqueur].nom }
      : {
        carte_en_cours: carte + 1,
        score_carte: { toi: m.cartes[carte].score[team], adversaire: m.cartes[carte].score[opp] },
        prochaine_manche: mancheCourante(m) + 1,
        ton_camp: side,
        plan_attendu: m.statut === 'en_cours' && !m.attente[team],
        adversaire_a_envoye_son_plan: !!m.attente[opp],
        tes_joueurs: m.eco[team].map((p, i) => ({ joueur: i + 1, nom: m.equipes[team].roster[i], credits: p.credits, arme: p.arme, armure: p.armure })),
        adversaire_equipement_visible: m.eco[opp].map((p, i) => ({ joueur: i + 1, nom: m.equipes[opp].roster[i], arme: p.arme, armure: p.armure })),
        serie_defaites: { toi: m.serie_defaites[team], adversaire: m.serie_defaites[opp] },
      }),
    manche_precedente: last ? roundSummary(m, last.ci, last.rec, team) : null,
    historique: all.map(({ ci, rec }) => `C${ci + 1}M${rec.n + 1} : ${rec.camps.attaque === team ? 'attaque' : 'défense'} ${rec.plans[rec.camps.attaque].site ? 'sur ' + rec.plans[rec.camps.attaque].site : ''}, ${rec.vainqueur === team ? 'gagnée' : 'perdue'} (${rec.resultat.raison})`),
    tendances_adverses: tendances(m, team),
  };
}

export function publicView(m) {
  return {
    id: m.id, mode: m.mode, statut: m.statut, cree: m.cree, maj: m.maj,
    equipes: m.equipes.map((e) => ({ nom: e.nom, bot: e.bot, modele: e.modele, roster: e.roster })),
    score_cartes: m.score_cartes,
    vainqueur: m.vainqueur,
    attente: m.attente.map(Boolean),
    camps_prochaine_manche: m.statut === 'en_cours' ? camps(m) : null,
    cartes: m.cartes.map((c, ci) => ({
      score: c.score, vainqueur: c.vainqueur,
      manches: c.manches.map((rec) => ({
        n: rec.n, camps: rec.camps, vainqueur: rec.vainqueur,
        raison: rec.resultat.raison, duree: rec.resultat.duree,
        plans: rec.plans, loadouts: rec.loadouts,
        joueurs: rec.resultat.joueurs, pose: rec.resultat.pose,
        evenements: rec.resultat.evenements,
      })),
    })),
  };
}
