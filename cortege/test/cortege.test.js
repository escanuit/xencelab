import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBrain, parseCondition, evalCondition } from '../src/brain.js';
import { HOUSE_BRAINS } from '../src/brains.js';
import { newGame, runGame, replayCombat } from '../src/game.js';
import { simulateCombat } from '../src/combat.js';
import { createCortege, memoryStore } from '../src/server.js';

const house = Object.values(HOUSE_BRAINS).map((md) => ({ md, brain: parseBrain(md).brain }));
const play = (seed) => {
  const meta = newGame({ id: 't', seed, joueurs: house.map((h) => ({ nom: h.brain.nom, md: h.md })) });
  return runGame(meta, house.map((h) => h.brain));
};

test('les cerveaux maison sont lisibles', () => {
  for (const [k, md] of Object.entries(HOUSE_BRAINS)) {
    const r = parseBrain(md);
    assert.deepEqual(r.errors, [], k);
  }
});

test('conditions : priorités ET / OU / NON et fonctions', () => {
  const ctx = { v: (n) => ({ pv: 8, tour: 12, toujours: 1 })[n] ?? 0, fn: (f, a) => (f === 'rivaux' && a === 'laiton' ? 2 : 0) };
  assert.equal(evalCondition(parseCondition('pv < 10 et tour >= 12'), ctx), true);
  assert.equal(evalCondition(parseCondition('non pv < 10 ou rivaux(Laiton) >= 2'), ctx), true);
  assert.equal(evalCondition(parseCondition('(pv > 10 ou tour > 20) et toujours'), ctx), false);
  assert.equal(evalCondition(parseCondition('copies(Grande Horloge) = 0'), ctx), true);
});

test('un cerveau illisible renvoie des erreurs claires avec la ligne', () => {
  const r = parseBrain('# X\n## Court terme\n1. SI pv < dix ALORS acheter tout\n2. danser\n## Combat\n- rempart : derriere');
  assert.equal(r.errors.length, 3);
  assert.match(r.errors[0], /^ligne 3 : condition inconnue « dix »/);
  assert.match(r.errors[1], /^ligne 4 : action inconnue/);
  assert.match(r.errors[2], /^ligne 6 :/);
});

test('combat déterministe', () => {
  const boards = [[{ id: 'grelot', rang: 1, x: 3, row: 0 }, { id: 'loupe', rang: 2, x: 3, row: 2 }], [{ id: 'bobine', rang: 1, x: 3, row: 0 }, { id: 'tasse', rang: 1, x: 2, row: 2 }]];
  const a = simulateCombat({ seed: 42, boards, record: true });
  const b = simulateCombat({ seed: 42, boards, record: true });
  assert.deepEqual(a, b);
  assert.ok([0, 1, -1].includes(a.vainqueur));
  assert.ok(a.frames.length > 2);
});

test('une partie complète à 6 : déterministe, classement complet, replays rejouables', () => {
  const r1 = play(123), r2 = play(123);
  assert.deepEqual(r1, r2);
  assert.deepEqual([...r1.classement].sort(), [0, 1, 2, 3, 4, 5]);
  assert.ok(r1.tours.length >= 8 && r1.tours.length <= 40, `${r1.tours.length} tours`);
  for (const t of r1.tours) {
    assert.ok(t.combats.length >= 1);
    for (const j of t.joueurs.filter(Boolean)) assert.ok(j.plateau.length <= j.niveau);
  }
  const last = r1.tours.at(-1);
  const rep = replayCombat(r1, last.n, 0);
  const c = last.combats[0];
  assert.equal(rep.vainqueur === -1 ? null : rep.vainqueur === 0 ? c.a : c.b, c.vainqueur);
});

test('parcours MCP : soumettre, essai, nouvelle version, essai contre la précédente, rapport', async () => {
  const app = createCortege(memoryStore(), { publicUrl: 'http://x' });
  const { cle } = await (await app.fetch(new Request('http://x/api/coach', { method: 'POST', body: '{"nom":"Test"}' }))).json();
  let id = 0;
  const call = async (name, args = {}) => {
    const r = await app.fetch(new Request(`http://x/mcp/${cle}`, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name, arguments: args } }) }));
    const j = await r.json();
    const txt = j.result.content[0].text;
    return { error: j.result.isError, data: j.result.isError ? txt : (txt.startsWith('{') ? JSON.parse(txt) : txt) };
  };
  const init = await (await app.fetch(new Request(`http://x/mcp/${cle}`, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 0, method: 'initialize', params: {} }) }))).json();
  assert.match(init.result.instructions, /Cortège/);
  assert.match((await call('get_catalogue')).data, /Grande Horloge/);
  const bad = await call('soumettre_cerveau', { contenu: '# X\n## Court terme\n1. voler' });
  assert.equal(bad.error, true);
  const ok = await call('soumettre_cerveau', { contenu: HOUSE_BRAINS.verrerie.replace('# Verrerie', '# Mon verre') });
  assert.equal(ok.data.version, 1);
  const e1 = await call('essai', { cerveau_id: ok.data.cerveau_id, parties: 6 });
  assert.equal(e1.data.parties, 6);
  assert.ok(e1.data.place_moyenne >= 1 && e1.data.place_moyenne <= 6);
  const v2 = await call('soumettre_cerveau', { cerveau_id: ok.data.cerveau_id, contenu: HOUSE_BRAINS.cendres, note: 'plus de suie' });
  assert.equal(v2.data.version, 2);
  const e2 = await call('essai', { cerveau_id: ok.data.cerveau_id, parties: 4, contre: 'version_precedente' });
  assert.match(e2.data.adversaires, /version précédente/);
  const rap = await call('rapport_partie', { partie_id: e2.data.partie_a_regarder.partie_id });
  assert.ok(rap.data.tours.length > 3);
  const mine = await call('mes_cerveaux');
  assert.equal(mine.data.cerveaux[0].versions.length, 2);
  // la partie conseillée se rejoue côté public
  const pg = await (await app.fetch(new Request(`http://x/api/p/${e2.data.partie_a_regarder.partie_id}`))).json();
  const cb = await (await app.fetch(new Request(`http://x/api/p/${pg.id}/combat/1/0`))).json();
  assert.ok(cb.frames.length > 1);
});
