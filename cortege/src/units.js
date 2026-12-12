// Automates de Cortège : 20 modèles originaux, 5 matières × 5 métiers, 5 paliers de prix.

export const MATIERES = {
  laiton: { nom: 'Laiton', paliers: [2, 4], effet: ['+20 armure aux Laiton', '+45 armure aux Laiton'] },
  porcelaine: { nom: 'Porcelaine', paliers: [2, 4], effet: ['bouclier de 120 au départ pour toute l\'équipe', 'bouclier de 280 au départ pour toute l\'équipe'] },
  osier: { nom: 'Osier', paliers: [2, 4], effet: ['+25 % de vitesse d\'attaque aux Osier', '+60 % de vitesse d\'attaque aux Osier'] },
  verre: { nom: 'Verre', paliers: [2, 4], effet: ['+30 % de puissance des capacités', '+75 % de puissance des capacités'] },
  suie: { nom: 'Suie', paliers: [2, 4], effet: ['les Suie volent 20 % des dégâts', 'les Suie volent 45 % des dégâts'] },
};
export const METIERS = {
  rempart: { nom: 'Rempart', paliers: [2, 4], effet: ['+250 PV aux Remparts', '+650 PV aux Remparts'], poste: 'devant' },
  duelliste: { nom: 'Duelliste', paliers: [2, 4], effet: ['+20 % de dégâts aux Duellistes', '+50 % de dégâts aux Duellistes'], poste: 'devant' },
  arbaletrier: { nom: 'Arbalétrier', paliers: [2, 4], effet: ['1 carreau sur 3 frappe deux fois', '1 carreau sur 2 frappe deux fois'], poste: 'fond' },
  souffleur: { nom: 'Souffleur', paliers: [2, 4], effet: ['+25 % de charge pour toute l\'équipe', '+60 % de charge pour toute l\'équipe'], poste: 'fond' },
  rouage: { nom: 'Rouage', paliers: [2, 3], effet: ['+8 % de vitesse d\'attaque pour toute l\'équipe', '+18 % de vitesse d\'attaque pour toute l\'équipe'], poste: 'milieu' },
};

// cap : capacité déclenchée quand la charge est pleine
const U = (id, nom, cout, matiere, metier, cap, desc) => ({ id, nom, cout, matiere, metier, cap, desc });
export const UNITS = Object.fromEntries([
  U('grelot', 'Grelot', 1, 'laiton', 'rempart', { type: 'bouclier', v: 220 }, 'Se couvre d\'un bouclier de 220.'),
  U('bobine', 'Bobine', 1, 'osier', 'duelliste', { type: 'frappe', v: 160 }, 'Frappe sa cible pour 160.'),
  U('tasse', 'Tasse-à-thé', 1, 'porcelaine', 'souffleur', { type: 'soin', v: 180 }, 'Soigne l\'allié le plus blessé de 180.'),
  U('fumeron', 'Fumeron', 1, 'suie', 'duelliste', { type: 'frappe', v: 150 }, 'Frappe sa cible pour 150.'),
  U('loupe', 'Loupe', 1, 'verre', 'arbaletrier', { type: 'frappe', v: 170 }, 'Tire un carreau concentré de 170.'),
  U('clenche', 'Clenche', 1, 'laiton', 'rouage', { type: 'etourdir', v: 80, d: 1.2 }, 'Étourdit sa cible 1,2 s (80 dégâts).'),
  U('vannier', 'Vannier', 2, 'osier', 'rempart', { type: 'bouclier', v: 320 }, 'Se couvre d\'un bouclier de 320.'),
  U('soufflet', 'Soufflet', 2, 'suie', 'souffleur', { type: 'onde', v: 140 }, 'Souffle une onde de 140 autour de sa cible.'),
  U('carillon', 'Carillon', 2, 'porcelaine', 'rouage', { type: 'etourdir', v: 110, d: 1.5 }, 'Étourdit sa cible 1,5 s (110 dégâts).'),
  U('prisme', 'Prisme', 2, 'verre', 'duelliste', { type: 'frappe', v: 260 }, 'Frappe sa cible pour 260.'),
  U('sonneur', 'Sonneur', 2, 'laiton', 'arbaletrier', { type: 'salve', v: 120 }, 'Salve de 120 sur 3 ennemis.'),
  U('poupee', 'Poupée de garde', 3, 'porcelaine', 'rempart', { type: 'bouclier', v: 520 }, 'Se couvre d\'un bouclier de 520.'),
  U('lanterne', 'Lanterne', 3, 'verre', 'souffleur', { type: 'onde', v: 230 }, 'Onde de lumière de 230 autour de sa cible.'),
  U('tisseuse', 'Tisseuse', 3, 'osier', 'arbaletrier', { type: 'salve', v: 170 }, 'Salve de 170 sur 3 ennemis.'),
  U('forgeron', 'Forgeron', 3, 'suie', 'rouage', { type: 'onde', v: 200 }, 'Coup de marteau de 200 autour de sa cible.'),
  U('colosse', 'Colosse de cuivre', 4, 'laiton', 'duelliste', { type: 'onde', v: 330 }, 'Écrase sa cible et ses voisins pour 330.'),
  U('vitrail', 'Vitrail', 4, 'verre', 'rempart', { type: 'etourdir', v: 200, d: 2 }, 'Aveugle sa cible 2 s (200 dégâts).'),
  U('ramoneur', 'Ramoneur', 4, 'suie', 'arbaletrier', { type: 'salve', v: 260 }, 'Salve de 260 sur 3 ennemis.'),
  U('horloge', 'Grande Horloge', 5, 'porcelaine', 'souffleur', { type: 'soin_equipe', v: 260 }, 'Soigne toute l\'équipe de 260.'),
  U('phenix', 'Phénix d\'osier', 5, 'osier', 'duelliste', { type: 'frappe', v: 900 }, 'Plonge sur sa cible pour 900.'),
].map((u) => [u.id, u]));

const BASE = {
  rempart: { pv: 650, pvT: 160, atq: 40, atqT: 10, vit: 0.6, portee: 1, armure: 30 },
  duelliste: { pv: 520, pvT: 140, atq: 58, atqT: 16, vit: 0.8, portee: 1, armure: 15 },
  arbaletrier: { pv: 430, pvT: 110, atq: 52, atqT: 15, vit: 0.75, portee: 4, armure: 5 },
  souffleur: { pv: 450, pvT: 110, atq: 36, atqT: 10, vit: 0.65, portee: 3, armure: 5 },
  rouage: { pv: 540, pvT: 120, atq: 46, atqT: 12, vit: 0.75, portee: 2, armure: 15 },
};
export const RANG_MULT = [0, 1, 1.8, 3.2];

export function statsOf(id, rang = 1) {
  const u = UNITS[id];
  const b = BASE[u.metier];
  const t = u.cout - 1;
  const m = RANG_MULT[rang];
  return {
    pv: Math.round((b.pv + b.pvT * t) * m),
    atq: Math.round((b.atq + b.atqT * t) * m),
    vit: b.vit,
    portee: b.portee,
    armure: b.armure,
    charge: u.metier === 'souffleur' ? 70 : 100,
    cap: { ...u.cap, v: Math.round(u.cap.v * m) },
  };
}

// Nombre d'automates distincts par affinité sur un plateau (liste d'ids)
export function countAffinities(ids) {
  const seen = new Set(ids);
  const c = {};
  for (const id of seen) {
    const u = UNITS[id];
    c[u.matiere] = (c[u.matiere] || 0) + 1;
    c[u.metier] = (c[u.metier] || 0) + 1;
  }
  return c;
}
export const AFFINITES = { ...MATIERES, ...METIERS };
// niveau de bonus actif (0, 1 ou 2) pour chaque affinité
export function activeBonuses(ids) {
  const c = countAffinities(ids);
  const out = {};
  for (const [k, a] of Object.entries(AFFINITES)) {
    const n = c[k] || 0;
    const lvl = n >= a.paliers[1] ? 2 : n >= a.paliers[0] ? 1 : 0;
    if (lvl) out[k] = lvl;
  }
  return out;
}
