import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateRound } from '../src/engine/sim.js';
import { clearLine, POINTS, findPath } from '../src/engine/map.js';
import { normalizePlan, PlanError } from '../src/game/plan.js';
import { botPlan } from '../src/game/bot.js';
import * as M from '../src/game/match.js';
import { createArena, memoryStore } from '../src/server.js';

const eco = (credits = 800, arme = 'ronce') => Array.from({ length: 5 }, () => ({ credits, arme, armure: false }));
const inputs = (seed) => {
  const a = normalizePlan(botPlan('attaque', eco(4000), 1), 'attaque', eco(4000));
  const d = normalizePlan(botPlan('defense', eco(4000), 2), 'defense', eco(4000));
  return { seed, attack: { plan: a.plan, loadouts: a.loadouts }, defense: { plan: d.plan, loadouts: d.loadouts } };
};

test('la carte : tous les points sont reliés et les apparitions ne se voient pas', () => {
  for (const [k, p] of Object.entries(POINTS)) if (k !== 'spawn_attaque') assert.ok(findPath(POINTS.spawn_attaque.x, POINTS.spawn_attaque.y, p.x, p.y).length, k);
  assert.equal(clearLine(POINTS.spawn_attaque.x, POINTS.spawn_attaque.y, POINTS.spawn_defense.x, POINTS.spawn_defense.y), false);
});

test('une manche est déterministe et le replay donne le même résultat', () => {
  const r1 = simulateRound(inputs(42));
  const r2 = simulateRound({ ...inputs(42), record: true });
  assert.equal(r1.vainqueur, r2.vainqueur);
  assert.equal(r1.duree, r2.duree);
  assert.deepEqual(r1.joueurs, r2.joueurs);
  assert.ok(r2.frames.length > 10);
});

test('les deux camps peuvent gagner', () => {
  const w = { attaque: 0, defense: 0 };
  for (let s = 1; s <= 60; s++) w[simulateRound(inputs(s)).vainqueur]++;
  assert.ok(w.attaque > 10 && w.defense > 10, JSON.stringify(w));
});

test('plan : achats refusés si les crédits manquent, erreurs claires', () => {
  const plan = { site: 'A', joueurs: Array.from({ length: 5 }, () => ({ achat: 'aiguille', armure: true, trajet: ['long_a'] })) };
  const n = normalizePlan(plan, 'attaque', eco(800));
  assert.equal(n.loadouts[0].arme, 'ronce');
  assert.equal(n.loadouts[0].armure, false);
  assert.ok(n.avertissements.length >= 5);
  assert.throws(() => normalizePlan({ site: 'C', joueurs: [] }, 'attaque', eco()), PlanError);
  assert.throws(() => normalizePlan({ site: 'A', joueurs: Array(5).fill({ trajet: ['nulle_part'] }) }, 'attaque', eco()), /nulle_part/);
});

test('un match bot contre bot va au bout du BO3', () => {
  const m = M.newMatch({ id: 'test1', mode: 'demo', equipes: [{ nom: 'A', bot: true }, { nom: 'B', bot: true }] });
  M.advance(m);
  assert.equal(m.statut, 'termine');
  assert.equal(Math.max(...m.score_cartes), 2);
  for (const c of m.cartes.filter((c) => c.vainqueur !== null)) assert.equal(Math.max(...c.score), 3);
  // économie : jamais négative, plafonnée
  for (const team of m.eco) for (const p of team) assert.ok(p.credits >= 0 && p.credits <= 9000);
});

test('MCP : partie complète contre le bot et duel entre deux IA', async () => {
  const arena = createArena(memoryStore(), { publicUrl: 'http://x', local: true });
  const call = async (key, method, params) => (await (await arena.fetch(new Request(`http://x/mcp/${key}`, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }))).json());
  const tool = async (key, name, args) => { const r = await call(key, 'tools/call', { name, arguments: args }); const t = r.result.content[0].text; if (r.result.isError) throw new Error(t); return JSON.parse(t); };
  const mk = async (nom) => (await (await arena.fetch(new Request('http://x/api/coach', { method: 'POST', body: JSON.stringify({ nom }) }))).json()).cle;
  const k1 = await mk('Un'), k2 = await mk('Deux');
  assert.equal((await call(k1, 'initialize', {})).result.serverInfo.name, 'xencelab-relais');
  assert.equal((await call(k1, 'tools/list')).result.tools.length, 6);
  assert.equal((await arena.fetch(new Request('http://x/mcp/inconnue', { method: 'POST', body: '{}' }))).status, 401);

  const planFor = (st, seed) => botPlan(st.ton_camp, st.tes_joueurs, seed);
  // contre le bot
  const c = await tool(k1, 'create_match', { adversaire: 'bot' });
  let st = c.etat;
  for (let i = 0; st.statut !== 'termine' && i < 20; i++) st = (await tool(k1, 'submit_plan', { match_id: c.match_id, plan: planFor(st, i) })).etat;
  assert.equal(st.statut, 'termine');
  // duel
  const d = await tool(k1, 'create_match', { adversaire: 'ia' });
  await assert.rejects(tool(k1, 'submit_plan', { match_id: d.match_id, plan: {} }), /rejoint/);
  await tool(k2, 'join_match', { match_id: d.match_id });
  let s1 = await tool(k1, 'get_match_state', { match_id: d.match_id });
  const r1 = await tool(k1, 'submit_plan', { match_id: d.match_id, plan: planFor(s1, 1) });
  assert.equal(r1.manche_jouee, false);
  await assert.rejects(tool(k1, 'submit_plan', { match_id: d.match_id, plan: planFor(s1, 1) }), /déjà/);
  const s2 = await tool(k2, 'get_match_state', { match_id: d.match_id });
  assert.equal(s2.adversaire_a_envoye_son_plan, true);
  assert.notEqual(s1.ton_camp, s2.ton_camp);
  const r2 = await tool(k2, 'submit_plan', { match_id: d.match_id, plan: planFor(s2, 2) });
  assert.equal(r2.manche_jouee, true);
  // la vue publique et le replay
  const pub = await (await arena.fetch(new Request(`http://x/api/m/${d.match_id}`))).json();
  assert.equal(pub.cartes[0].manches.length, 1);
  const rep = await (await arena.fetch(new Request(`http://x/api/m/${d.match_id}/replay/0/0`))).json();
  assert.equal(rep.raison, pub.cartes[0].manches[0].raison);
  assert.equal(rep.duree, pub.cartes[0].manches[0].duree);
  assert.ok(rep.frames.length > 0);
  await assert.rejects(tool(k2, 'get_match_state', { match_id: c.match_id }), /ne joues pas/);
});
