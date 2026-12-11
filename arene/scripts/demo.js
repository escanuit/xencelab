// Joue un match complet bot contre bot dans le terminal (sans serveur).
import * as M from '../src/game/match.js';
const m = M.newMatch({ id: 'demo' + Date.now().toString(36), mode: 'demo', equipes: [{ nom: 'Bot Menthe', bot: true }, { nom: 'Bot Rose', bot: true }] });
M.advance(m);
m.cartes.forEach((c, ci) => {
  console.log(`\nCarte ${ci + 1} : ${c.score[0]}-${c.score[1]}`);
  c.manches.forEach((r) => console.log(`  M${r.n + 1} ${m.equipes[r.camps.attaque].nom} attaque ${r.plans[r.camps.attaque].site} → ${m.equipes[r.vainqueur].nom} (${r.resultat.raison}, ${r.resultat.duree} s)`));
});
console.log(`\nVainqueur : ${m.equipes[m.vainqueur].nom} (${m.score_cartes.join('-')})`);
