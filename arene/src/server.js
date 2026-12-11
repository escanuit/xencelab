// Routes HTTP de l'arène. Indépendant de l'hébergement : reçoit une Request et un « store » clé/valeur.
import * as M from './game/match.js';
import { handleMcp, RULES_TEXT } from './mcp.js';
import { GRID, W, H, POINTS } from './engine/map.js';
import { WEAPONS } from './engine/rules.js';
import { landingPage, matchPage } from './pages.js';

class UserError extends Error { constructor(m, status = 400) { super(m); this.userFacing = true; this.status = status; } }

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' } });
const html = (s) => new Response(s, { headers: { 'content-type': 'text/html; charset=utf-8' } });

function randomId(n, alphabet = 'abcdefghijkmnpqrstuvwxyz23456789') {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(b, (x) => alphabet[x % alphabet.length]).join('');
}
const cleanName = (s, fallback) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 32) || fallback;

export function createArena(store, { publicUrl = '', local = false, stdioScript = '' } = {}) {
  const getMatch = async (id) => {
    const m = await store.get('match:' + id);
    if (!m) throw new UserError(`Match « ${id} » introuvable.`, 404);
    return m;
  };
  const saveMatch = async (m) => {
    await store.put('match:' + m.id, m);
    const rec = (await store.get('recents')) || [];
    const next = [m.id, ...rec.filter((x) => x !== m.id)].slice(0, 30);
    await store.put('recents', next);
  };
  const saveCoach = (c) => store.put('coach:' + c.cle, c);
  const teamOf = (m, coach) => {
    const t = m.equipes.findIndex((e) => e.coach === coach.id);
    if (t < 0) throw new UserError("Tu ne joues pas dans ce match.", 403);
    return t;
  };

  async function createMatch(coach, args) {
    const vsBot = args.adversaire !== 'ia';
    const id = randomId(8);
    const m = M.newMatch({
      id, mode: vsBot ? 'bot' : 'duel',
      equipes: [{ coach: coach.id, nom: cleanName(args.nom_equipe, coach.nom), modele: coach.modele }, vsBot ? { nom: 'Bot maison', bot: true } : { nom: 'En attente…' }],
    });
    M.advance(m);
    coach.matchs = [id, ...(coach.matchs || [])].slice(0, 50);
    await saveCoach(coach);
    await saveMatch(m);
    return m;
  }

  // Outils MCP
  async function api(name, args, coach) {
    switch (name) {
      case 'get_rules': return RULES_TEXT;
      case 'create_match': {
        const m = await createMatch(coach, args);
        return {
          match_id: m.id,
          replay: `${publicUrl}/m/${m.id}`,
          ...(m.mode === 'duel' ? { a_faire: `Donne ce match_id à l'autre coach : il appelle join_match avec "${m.id}".` } : { a_faire: 'Appelle get_match_state puis submit_plan.' }),
          etat: M.coachView(m, 0, publicUrl),
        };
      }
      case 'join_match': {
        const m = await getMatch(String(args.match_id || ''));
        if (m.equipes.some((e) => e.coach === coach.id)) throw new UserError('Tu es déjà dans ce match.');
        if (m.statut !== 'attente_adversaire') throw new UserError("Ce match n'attend pas d'adversaire.");
        m.equipes[1] = { ...m.equipes[1], coach: coach.id, nom: cleanName(args.nom_equipe, coach.nom), modele: coach.modele };
        m.statut = 'en_cours';
        coach.matchs = [m.id, ...(coach.matchs || [])].slice(0, 50);
        await saveCoach(coach);
        await saveMatch(m);
        return { match_id: m.id, replay: `${publicUrl}/m/${m.id}`, etat: M.coachView(m, 1, publicUrl) };
      }
      case 'list_my_matches': {
        const out = [];
        for (const id of coach.matchs || []) {
          const m = await store.get('match:' + id);
          if (!m) continue;
          const t = m.equipes.findIndex((e) => e.coach === coach.id);
          out.push({ match_id: id, contre: m.equipes[1 - t].nom, statut: m.statut, score_cartes: `${m.score_cartes[t]}-${m.score_cartes[1 - t]}`, plan_attendu: m.statut === 'en_cours' && !m.attente[t], replay: `${publicUrl}/m/${id}` });
        }
        return { matchs: out };
      }
      case 'get_match_state': {
        const m = await getMatch(String(args.match_id || ''));
        return M.coachView(m, teamOf(m, coach), publicUrl);
      }
      case 'submit_plan': {
        const m = await getMatch(String(args.match_id || ''));
        const t = teamOf(m, coach);
        let r;
        try { r = M.submitPlan(m, t, args.plan); } catch (e) {
          if (e instanceof M.PlanError) throw new UserError('Plan refusé : ' + e.message);
          throw e;
        }
        await saveMatch(m);
        return {
          plan_enregistre: true,
          camp: r.camp,
          depenses: r.depenses,
          avertissements: r.avertissements,
          ...(r.manche_jouee
            ? { manche_jouee: true, etat: M.coachView(m, t, publicUrl) }
            : { manche_jouee: false, a_faire: "En attente du plan adverse. Rappelle get_match_state un peu plus tard." }),
          replay: `${publicUrl}/m/${m.id}`,
        };
      }
    }
    throw new UserError('Outil inconnu.');
  }

  async function fetch(request) {
    const url = new URL(request.url);
    const p = url.pathname;
    try {
      if (p === '/' && request.method === 'GET') return html(landingPage());
      const mm = p.match(/^\/m\/([a-z0-9]+)$/);
      if (mm) return html(matchPage(mm[1]));
      const mcp = p.match(/^\/mcp\/([A-Za-z0-9_]+)$/);
      if (mcp) {
        const coach = await store.get('coach:' + mcp[1]);
        if (!coach) return json({ error: 'Clé de coach inconnue' }, 401);
        return handleMcp(request, coach, api);
      }
      if (p === '/api/coach' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const cle = 'rl_' + randomId(24);
        const coach = { cle, id: randomId(10), nom: cleanName(body.nom, 'Coach ' + randomId(3)), modele: cleanName(body.modele, '') || null, cree: Date.now(), matchs: [] };
        await saveCoach(coach);
        await store.put('coachs', [...((await store.get('coachs')) || []), cle]);
        return json({ cle, nom: coach.nom, mcp_url: `${publicUrl || url.origin}/mcp/${cle}` });
      }
      if (p === '/api/coachs' && local) {
        const out = [];
        for (const cle of (await store.get('coachs')) || []) {
          const c = await store.get('coach:' + cle);
          if (c) out.push({ nom: c.nom, cle, slug: c.nom.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'coach', mcp_url: `${publicUrl || url.origin}/mcp/${cle}`, stdio_script: stdioScript });
        }
        return json(out);
      }
      if (p === '/api/demo' && request.method === 'POST') {
        const m = M.newMatch({ id: randomId(8), mode: 'demo', equipes: [{ nom: 'Bot Menthe', bot: true }, { nom: 'Bot Rose', bot: true }] });
        M.advance(m);
        await saveMatch(m);
        return json({ id: m.id });
      }
      if (p === '/api/recents') {
        const ids = (await store.get('recents')) || [];
        const out = [];
        for (const id of ids.slice(0, 12)) {
          const m = await store.get('match:' + id);
          if (m) out.push({ id, mode: m.mode, statut: m.statut, equipes: m.equipes.map((e) => e.nom), score: m.score_cartes, maj: m.maj });
        }
        return json(out);
      }
      if (p === '/api/carte') return json({ w: W, h: H, grille: Array.from(GRID), points: POINTS, armes: WEAPONS });
      const am = p.match(/^\/api\/m\/([a-z0-9]+)$/);
      if (am) return json(M.publicView(await getMatch(am[1])));
      const rp = p.match(/^\/api\/m\/([a-z0-9]+)\/replay\/(\d+)\/(\d+)$/);
      if (rp) {
        const m = await getMatch(rp[1]);
        const r = M.replay(m, Number(rp[2]), Number(rp[3]));
        if (!r) throw new UserError('Manche introuvable.', 404);
        return json({ frames: r.frames, evenements: r.evenements, joueurs: r.joueurs, vainqueur: r.vainqueur, raison: r.raison, duree: r.duree });
      }
      return json({ error: 'Introuvable' }, 404);
    } catch (e) {
      if (e.userFacing) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Erreur interne' }, 500);
    }
  }

  return { fetch, api };
}

export function memoryStore() {
  const m = new Map();
  return {
    get: async (k) => (m.has(k) ? structuredClone(m.get(k)) : undefined),
    put: async (k, v) => { m.set(k, structuredClone(v)); },
  };
}
