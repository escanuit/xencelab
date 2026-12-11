// Le bot maison : plans scriptés avec un peu de hasard et des habitudes exploitables
// (il préfère le site B en attaque et laisse souvent le long A léger en défense).
import { rng } from '../engine/rng.js';

const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

function buys(team, r) {
  const avg = team.reduce((s, p) => s + p.credits, 0) / 5;
  const eco = avg < 2600 && team.filter((p) => p.arme !== 'ronce').length < 3;
  return team.map((p, i) => {
    if (eco) return { achat: 'garder', armure: p.credits >= 900 && r() < 0.5 };
    if (p.arme !== 'ronce') return { achat: 'garder', armure: true };
    const sniper = i === 2 && p.credits >= 4600 + 900;
    return { achat: sniper ? 'aiguille' : p.credits >= 2800 ? 'lance' : p.credits >= 1300 ? 'guepe' : 'garder', armure: true };
  });
}

const ATTACKS = {
  B: [
    { name: 'Tunnel en force', tempo: 'normal', routes: [['liaison_b', 'tunnel_b'], ['liaison_b', 'tunnel_b'], ['liaison_b', 'tunnel_b'], ['milieu_bas', 'milieu', 'court_b'], ['liaison_a', 'long_a']], smokes: ['entree_tunnel_b', null, null, 'entree_court_b', null], postures: ['prudent', 'agressif', 'prudent', 'prudent', 'lurk'] },
    { name: 'Rush B', tempo: 'rush', routes: [['liaison_b', 'tunnel_b'], ['liaison_b', 'tunnel_b'], ['liaison_b', 'tunnel_b'], ['liaison_b', 'tunnel_b'], ['milieu_bas', 'milieu', 'court_b']], smokes: ['entree_tunnel_b', 'site_b', null, null, null], postures: ['agressif', 'agressif', 'agressif', 'prudent', 'prudent'] },
  ],
  A: [
    { name: 'Long A lent', tempo: 'lent', routes: [['liaison_a', 'long_a'], ['liaison_a', 'long_a'], ['milieu_bas', 'milieu', 'court_a'], ['milieu_bas', 'milieu', 'court_a'], ['liaison_b', 'tunnel_b']], smokes: ['entree_long_a', null, 'entree_court_a', null, null], postures: ['prudent', 'prudent', 'agressif', 'prudent', 'lurk'] },
  ],
};
const DEFENSES = [
  { name: 'Standard', rotation: 'rapide', posts: [['fond_a'], ['site_a'], ['milieu_haut', 'milieu'], ['site_b'], ['entree_tunnel_b']], postures: ['ancre', 'prudent', 'prudent', 'prudent', 'prudent'] },
  { name: 'Lourd B', rotation: 'prudente', posts: [['site_a'], ['milieu_haut'], ['site_b'], ['fond_b'], ['entree_tunnel_b']], postures: ['ancre', 'prudent', 'prudent', 'ancre', 'agressif'] },
  { name: 'Pression milieu', rotation: 'rapide', posts: [['entree_long_a'], ['site_a'], ['milieu'], ['court_b'], ['site_b']], postures: ['prudent', 'prudent', 'agressif', 'agressif', 'ancre'] },
];

const LINES = {
  attaque: ['On joue vite et propre, personne ne traîne.', 'Balise en place avant la minute, c\'est l\'objectif.', 'Ils nous attendent ailleurs. Parfait.'],
  defense: ['On tient, on ne lâche rien gratuitement.', 'Chaque mètre se paie. On rote au premier contact.', 'Ils vont venir par le tunnel, comme d\'habitude.'],
};

export function botPlan(side, team, seed) {
  const r = rng(seed ^ 0x5eed);
  const b = buys(team, r);
  if (side === 'attaque') {
    const site = r() < 0.68 ? 'B' : 'A';
    const s = pick(r, ATTACKS[site]);
    return {
      replique: pick(r, LINES.attaque),
      strategie: `Bot maison : « ${s.name} » sur le site ${site}.`,
      site, tempo: s.tempo, porteur: 1,
      joueurs: s.routes.map((tr, i) => ({ ...b[i], trajet: tr, posture: s.postures[i], fumigene: s.smokes[i] && team[i].credits >= 3000 ? s.smokes[i] : null })),
    };
  }
  const s = pick(r, DEFENSES);
  return {
    replique: pick(r, LINES.defense),
    strategie: `Bot maison : défense « ${s.name} ».`,
    rotation: s.rotation,
    joueurs: s.posts.map((tr, i) => ({ ...b[i], trajet: tr, posture: s.postures[i], fumigene: null })),
  };
}
