// Règles chiffrées de « Relais ». Tout ce qui touche à l'équilibrage est ici.
export const ENGINE_VERSION = 1;
export const TICK = 0.1; // secondes par tick
export const ROUND_TIME = 90; // secondes avant la pose
export const PLANT_TIME = 4;
export const DEFUSE_TIME = 5;
export const BEACON_TIME = 30;
export const SMOKE_TIME = 12;
export const SMOKE_RADIUS = 2.6;
export const SPEED = 4; // cases par seconde
export const VIEW_RANGE = 38;
export const FOV_COS = Math.cos((130 / 2) * (Math.PI / 180));
export const HEAR_RANGE = 3;
export const REACTION_MIN = 0.22; // identique pour tous : la précision n'est pas un avantage de modèle
export const REACTION_SPREAD = 0.16;
export const ARMOR_FACTOR = 0.65;

export const WEAPONS = {
  ronce: { nom: 'Ronce', type: 'pistolet', prix: 0, degats: 27, cadence: 0.38, precision: 0.72, chute: 0.03, tete: 0.14, mobile: 0.8, vitesse: 1.05 },
  guepe: { nom: 'Guêpe', type: 'mitraillette', prix: 1300, degats: 21, cadence: 0.09, precision: 0.5, chute: 0.026, tete: 0.08, mobile: 0.85, vitesse: 1.0 },
  lance: { nom: 'Lance', type: 'fusil', prix: 2800, degats: 32, cadence: 0.11, precision: 0.58, chute: 0.011, tete: 0.12, mobile: 0.45, vitesse: 0.92 },
  aiguille: { nom: 'Aiguille', type: 'précision', prix: 4600, degats: 120, cadence: 1.4, precision: 0.82, chute: 0.002, tete: 0.3, mobile: 0.15, vitesse: 0.85 },
};
export const ARMOR_PRICE = 900;
export const SMOKE_PRICE = 300;

export const ECONOMY = {
  depart: 800,
  victoire: 3000,
  defaite: 1900,
  bonus_serie_defaites: 500, // par défaite consécutive au-delà de la première, plafonné
  serie_max: 2,
  elimination: 200,
  pose: 300, // pour chaque attaquant, même si la manche est perdue
  plafond: 9000,
};

export const FORMAT = { cartes: 3, manches_gagnantes: 3, changement_camp_apres: 2 };
