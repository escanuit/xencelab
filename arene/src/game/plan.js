// Validation et normalisation d'un plan envoyé par une IA (ou par le bot maison).
import { POINTS } from '../engine/map.js';
import { WEAPONS, ARMOR_PRICE, SMOKE_PRICE } from '../engine/rules.js';

export class PlanError extends Error {}

const POSTURES = { attaque: ['prudent', 'agressif', 'lurk'], defense: ['prudent', 'agressif', 'ancre'] };
const clip = (s, n) => String(s ?? '').trim().slice(0, n);

// Équipement d'un joueur au début de la manche : { credits, arme, armure }
// Renvoie { plan, loadouts, avertissements, depenses }
export function normalizePlan(raw, side, team) {
  if (!raw || typeof raw !== 'object') throw new PlanError('Le plan doit être un objet JSON.');
  const warn = [];
  const plan = {
    replique: clip(raw.replique, 220),
    strategie: clip(raw.strategie, 900),
  };
  if (side === 'attaque') {
    const site = String(raw.site || '').toUpperCase();
    if (!['A', 'B'].includes(site)) throw new PlanError('« site » doit valoir "A" ou "B" en attaque.');
    plan.site = site;
    plan.tempo = ['rush', 'normal', 'lent'].includes(raw.tempo) ? raw.tempo : 'normal';
    if (raw.tempo && plan.tempo !== raw.tempo) warn.push(`tempo « ${raw.tempo} » inconnu, remplacé par « normal ».`);
    const p = Number.isInteger(raw.porteur) ? raw.porteur : 0;
    plan.porteur = p >= 0 && p < 5 ? p : 0;
  } else {
    plan.rotation = raw.rotation === 'prudente' ? 'prudente' : 'rapide';
  }
  const js = Array.isArray(raw.joueurs) ? raw.joueurs : [];
  if (js.length !== 5) throw new PlanError('« joueurs » doit contenir exactement 5 entrées (une par joueur, dans l\'ordre 1 à 5).');
  const loadouts = [];
  let depenses = 0;
  plan.joueurs = js.map((j, i) => {
    j = j || {};
    const trajet = (Array.isArray(j.trajet) ? j.trajet : [j.trajet]).filter(Boolean).map(String).slice(0, 6);
    const bad = trajet.filter((k) => !POINTS[k]);
    if (bad.length) throw new PlanError(`Joueur ${i + 1} : point(s) inconnu(s) ${bad.join(', ')}. Points valides : ${Object.keys(POINTS).join(', ')}.`);
    if (!trajet.length) throw new PlanError(`Joueur ${i + 1} : « trajet » doit contenir au moins un point.`);
    let posture = POSTURES[side].includes(j.posture) ? j.posture : 'prudent';
    if (j.posture && posture !== j.posture) warn.push(`Joueur ${i + 1} : posture « ${j.posture} » non disponible en ${side}, remplacée par « prudent ».`);
    let fumigene = j.fumigene && POINTS[j.fumigene] ? j.fumigene : null;
    if (j.fumigene && !fumigene) warn.push(`Joueur ${i + 1} : cible de fumigène « ${j.fumigene} » inconnue, ignorée.`);

    // achats
    const eq = team[i];
    let credits = eq.credits;
    let arme = eq.arme;
    const achat = String(j.achat || 'garder').toLowerCase();
    if (achat !== 'garder' && achat !== arme) {
      if (!WEAPONS[achat]) throw new PlanError(`Joueur ${i + 1} : arme « ${achat} » inconnue. Choix : garder, ${Object.keys(WEAPONS).join(', ')}.`);
      if (WEAPONS[achat].prix <= credits) { credits -= WEAPONS[achat].prix; arme = achat; }
      else warn.push(`Joueur ${i + 1} : pas assez de crédits pour ${WEAPONS[achat].nom} (${WEAPONS[achat].prix} ¢, il a ${credits} ¢), il garde ${WEAPONS[arme].nom}.`);
    }
    let armure = eq.armure;
    if (j.armure && !armure) {
      if (ARMOR_PRICE <= credits) { credits -= ARMOR_PRICE; armure = true; } else warn.push(`Joueur ${i + 1} : pas assez de crédits pour l'armure.`);
    }
    let fumi = false;
    if (fumigene) {
      if (SMOKE_PRICE <= credits) { credits -= SMOKE_PRICE; fumi = true; } else { warn.push(`Joueur ${i + 1} : pas assez de crédits pour le fumigène.`); fumigene = null; }
    }
    depenses += eq.credits - credits;
    loadouts.push({ arme, armure, fumigene: fumi, credits_restants: credits });
    return { achat, armure: !!j.armure, fumigene, trajet, posture };
  });
  return { plan, loadouts, avertissements: warn, depenses };
}
