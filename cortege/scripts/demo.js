// Une partie à 6 cerveaux maison dans le terminal.
import { parseBrain } from '../src/brain.js';
import { HOUSE_BRAINS } from '../src/brains.js';
import { newGame, runGame } from '../src/game.js';
import { UNITS } from '../src/units.js';

const entries = Object.values(HOUSE_BRAINS).map((md) => ({ md, brain: parseBrain(md).brain }));
const seed = Number(process.argv[2]) || Date.now() % 100000;
const meta = newGame({ id: 'demo', seed, joueurs: entries.map((e) => ({ nom: e.brain.nom, md: e.md })) });
const res = runGame(meta, entries.map((e) => e.brain));
console.log(`Partie seed ${seed} : ${res.tours.length} tours`);
for (const t of res.tours) {
  console.log(`\nTour ${t.n}`);
  t.joueurs.forEach((j, i) => { if (j) console.log(`  ${meta.joueurs[i].nom.padEnd(16)} PV ${String(j.pv).padStart(2)}→${String(j.pv_apres).padStart(2)}  niv ${j.niveau}  ${j.phase.padEnd(12)} ${j.plateau.map((u) => UNITS[u.id].nom + '★'.repeat(u.rang - 1)).join(', ')}`); });
}
console.log('\nClassement :');
res.classement.forEach((i, k) => console.log(`  ${k + 1}. ${meta.joueurs[i].nom}`));
