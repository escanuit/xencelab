// Chiffres du jeu : réserve, boutique, économie, niveaux, dégâts.
export const LOBBY = 6;
export const PV_DEPART = 30;
export const MAX_TOURS = 40;
export const BANC = 6;
export const BOUTIQUE = 5;
export const NIVEAU_MAX = 8;
export const PRIX = { relance: 2, xp: 4, xp_gain: 4 };
// exemplaires de chaque automate dans la réserve commune, par palier de prix
export const RESERVE = { 1: 16, 2: 13, 3: 10, 4: 8, 5: 5 };
// chances (%) de chaque palier en boutique selon le niveau
export const CHANCES = {
  1: [100, 0, 0, 0, 0], 2: [100, 0, 0, 0, 0], 3: [75, 25, 0, 0, 0], 4: [55, 30, 15, 0, 0],
  5: [40, 35, 22, 3, 0], 6: [28, 38, 26, 7, 1], 7: [18, 30, 35, 14, 3], 8: [12, 22, 33, 25, 8],
};
// expérience pour passer au niveau suivant
export const XP_SUIVANT = { 1: 2, 2: 2, 3: 6, 4: 10, 5: 20, 6: 32, 7: 48 };
export const ECO = { depart: 4, base: 5, interet_par: 10, interet_max: 3, xp_passive: 2 };
export const serieBonus = (n) => (n >= 4 ? 2 : n >= 2 ? 1 : 0);
// PV perdus par le perdant d'un combat
export const degatsDefaite = (tour, survivants) => 1 + survivants + Math.floor((tour - 1) / 6);
