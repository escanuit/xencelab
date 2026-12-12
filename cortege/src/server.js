// Routes HTTP de Cortège. Indépendant de l'hébergement : reçoit une Request et un « store » clé/valeur.
import { parseBrain, catalogueText } from './brain.js';
import { HOUSE_BRAINS } from './brains.js';
import { newGame, runGame, replayCombat } from './game.js';
import { hashSeed } from './rng.js';
import { UNITS, MATIERES, METIERS } from './units.js';
import { handleMcp, GUIDE } from './mcp.js';
import { landingPage, gamePage } from './pages.js';

class UserError extends Error { constructor(m, status = 400) { super(m); this.userFacing = true; this.status = status; } }
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' } });
const html = (s) => new Response(s, { headers: { 'content-type': 'text/html; charset=utf-8' } });
function randomId(n, alphabet = 'abcdefghijkmnpqrstuvwxyz23456789') {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(b, (x) => alphabet[x % alphabet.length]).join('');
}
const cleanName = (s, fallback) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40) || fallback;

const HOUSE = Object.entries(HOUSE_BRAINS).map(([key, md]) => ({ key, md, brain: parseBrain(md).brain }));

export function createCortege(store, { publicUrl = '', local = false, stdioScript = '' } = {}) {
  const url = (id) => `${publicUrl}/p/${id}`;

  async function saveGame(g) {
    await store.put('partie:' + g.id, g);
    const rec = (await store.get('recents')) || [];
    await store.put('recents', [g.id, ...rec.filter((x) => x !== g.id)].slice(0, 40));
  }
  async function getGame(id) {
    const g = await store.get('partie:' + id);
    if (!g) throw new UserError(`Partie « ${id} » introuvable.`, 404);
    return g;
  }
  async function getBrain(id, coach) {
    const b = await store.get('cerveau:' + id);
    if (!b) throw new UserError(`Cerveau « ${id} » introuvable.`, 404);
    if (coach && b.coach !== coach.id) throw new UserError("Ce cerveau n'est pas à toi.", 403);
    return b;
  }

  // Joue une partie complète. entries : [{ nom, md, brain, auteur, cerveauId, version }] (6 au total)
  function play(entries, seed) {
    const meta = newGame({ id: randomId(8), seed, joueurs: entries.map((e) => ({ nom: e.nom, md: e.md, auteur: e.auteur, cerveauId: e.cerveauId, version: e.version })) });
    const result = runGame(meta, entries.map((e) => e.brain));
    return { ...meta, statut: 'terminee', result };
  }
  const shuffle = (arr, seed) => { const a = [...arr]; let s = seed; for (let i = a.length - 1; i > 0; i--) { s = hashSeed(s, i); const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const houseEntries = (n, seed) => shuffle(HOUSE, hashSeed(seed, 'maison')).slice(0, n).map((h) => ({ nom: h.brain.nom, md: h.md, brain: h.brain, auteur: 'maison' }));

  function versionEntry(b, v, coach) {
    const ver = b.versions.find((x) => x.v === v) || b.versions.at(-1);
    const { brain } = parseBrain(ver.md);
    return { nom: `${b.nom} v${ver.v}`, md: ver.md, brain, auteur: coach?.nom || 'humain', cerveauId: b.id, version: ver.v };
  }

  function lobbyFor(entry, contre, seed, b) {
    let others;
    const prevV = b && b.versions.filter((x) => x.v < entry.version).at(-1);
    if (contre === 'version_precedente' && prevV) {
      const prev = versionEntry(b, prevV.v);
      others = [prev, ...houseEntries(4, seed)];
    } else others = houseEntries(5, seed);
    return shuffle([entry, ...others], seed);
  }

  // ---------- Outils MCP ----------
  async function api(name, args, coach) {
    switch (name) {
      case 'get_catalogue': return GUIDE + '\n\n' + catalogueText() + '\n\nEXEMPLE COMPLET (cerveau maison « Forge lente ») :\n\n' + HOUSE_BRAINS.forge_lente;
      case 'soumettre_cerveau': {
        const md = String(args.contenu || '');
        const { brain, errors, warnings } = parseBrain(md);
        if (errors.length) throw new UserError('Cerveau refusé :\n- ' + errors.join('\n- ') + (warnings.length ? '\nAvertissements :\n- ' + warnings.join('\n- ') : ''));
        let b;
        if (args.cerveau_id) b = await getBrain(String(args.cerveau_id), coach);
        else {
          b = { id: randomId(8), coach: coach.id, nom: cleanName(args.nom || brain.nom, 'Cerveau'), versions: [], cree: Date.now() };
          coach.cerveaux = [b.id, ...(coach.cerveaux || [])];
          await store.put('coach:' + coach.cle, coach);
        }
        const v = (b.versions.at(-1)?.v || 0) + 1;
        b.versions.push({ v, md, cree: Date.now(), note: String(args.note || '').slice(0, 300) });
        if (b.versions.length > 40) b.versions = b.versions.slice(-40);
        await store.put('cerveau:' + b.id, b);
        return { cerveau_id: b.id, nom: b.nom, version: v, avertissements: warnings, a_faire: `Teste-le avec essai (cerveau_id "${b.id}").` };
      }
      case 'mes_cerveaux': {
        const out = [];
        for (const id of coach.cerveaux || []) {
          const b = await store.get('cerveau:' + id);
          if (b) out.push({ cerveau_id: b.id, nom: b.nom, versions: b.versions.map((v) => ({ version: v.v, note: v.note || undefined, essai: v.essai || undefined })) });
        }
        return { cerveaux: out };
      }
      case 'voir_cerveau': {
        const b = await getBrain(String(args.cerveau_id || ''), coach);
        const ver = b.versions.find((x) => x.v === Number(args.version)) || b.versions.at(-1);
        return `Cerveau ${b.nom}, version ${ver.v}${ver.note ? ' (' + ver.note + ')' : ''}\n\n${ver.md}`;
      }
      case 'essai': {
        const b = await getBrain(String(args.cerveau_id || ''), coach);
        const entry = versionEntry(b, Number(args.version) || b.versions.at(-1).v, coach);
        const n = Math.max(1, Math.min(100, Number(args.parties) || 30));
        const contre = args.contre === 'version_precedente' ? 'version_precedente' : 'maison';
        const places = [], pertesParPhase = {}, declenches = {}, elim = [];
        let planB = 0, best = null;
        const base = hashSeed(b.id, entry.version, Date.now());
        for (let k = 0; k < n; k++) {
          const seed = hashSeed(base, k);
          const lobby = lobbyFor(entry, contre, seed, b);
          const g = play(lobby, seed);
          const me = lobby.indexOf(entry);
          const j = g.result.joueurs[me];
          places.push(j.place);
          if (j.plan_b) planB++;
          if (j.elimine_au) elim.push(j.elimine_au);
          for (const [l, c] of Object.entries(j.declenches)) declenches[l] = (declenches[l] || 0) + c;
          for (const t of g.result.tours) {
            const r = t.joueurs[me]; if (!r) continue;
            const lost = r.pv - r.pv_apres; if (lost > 0) pertesParPhase[r.phase] = (pertesParPhase[r.phase] || 0) + lost;
          }
          if (k === 0 || Math.abs(j.place - 2.5) < Math.abs(best.place - 2.5)) best = { g, place: j.place };
        }
        await saveGame(best.g);
        const { brain } = parseBrain(entry.md);
        const jamais = Object.values(brain.regles).flat().filter((r) => !declenches[r.ligne]).map((r) => `ligne ${r.ligne} : ${r.texte}`);
        const moy = places.reduce((a, x) => a + x, 0) / n;
        const resume = { place_moyenne: Math.round(moy * 100) / 100, top1: Math.round((places.filter((x) => x === 1).length / n) * 100) + ' %', top3: Math.round((places.filter((x) => x <= 3).length / n) * 100) + ' %' };
        const ver = b.versions.find((x) => x.v === entry.version);
        ver.essai = { ...resume, parties: n, contre };
        await store.put('cerveau:' + b.id, b);
        return {
          cerveau: `${b.nom} v${entry.version}`, parties: n, adversaires: contre === 'version_precedente' ? 'ta version précédente + 4 cerveaux maison' : '5 cerveaux maison',
          ...resume,
          repartition_places: [1, 2, 3, 4, 5, 6].map((p) => `${p}e : ${places.filter((x) => x === p).length}`).join(', '),
          elimine_en_moyenne_au_tour: elim.length ? Math.round((elim.reduce((a, x) => a + x, 0) / elim.length) * 10) / 10 : null,
          pv_perdus_par_phase: Object.fromEntries(Object.entries(pertesParPhase).map(([k, v]) => [k, Math.round((v / n) * 10) / 10])),
          plan_b_utilise: Math.round((planB / n) * 100) + ' %',
          reflexes_jamais_declenches: jamais,
          partie_a_regarder: { partie_id: best.g.id, place: best.place, replay: url(best.g.id) },
        };
      }
      case 'regarder': {
        const b = await getBrain(String(args.cerveau_id || ''), coach);
        const entry = versionEntry(b, Number(args.version) || b.versions.at(-1).v, coach);
        const seed = hashSeed(b.id, Date.now(), Math.random());
        const g = play(lobbyFor(entry, args.contre, seed, b), seed);
        await saveGame(g);
        const me = g.joueurs.findIndex((j) => j.cerveauId === b.id && j.version === entry.version);
        return { partie_id: g.id, replay: url(g.id), place: g.result.joueurs[me].place, tours: g.result.tours.length };
      }
      case 'rapport_partie': {
        const g = await getGame(String(args.partie_id || ''));
        const me = g.joueurs.findIndex((j) => j.cerveauId && coach.cerveaux?.includes(j.cerveauId));
        if (me < 0) throw new UserError("Aucun de tes cerveaux ne joue dans cette partie.");
        const j = g.result.joueurs[me];
        return {
          joueur: g.joueurs[me].nom, place: j.place, elimine_au: j.elimine_au,
          tours: g.result.tours.filter((t) => t.joueurs[me]).map((t) => {
            const r = t.joueurs[me];
            const c = t.combats.find((x) => x.a === me || x.b === me);
            const adv = c ? (c.a === me ? c.b : c.a) : null;
            return {
              tour: t.n, pv: `${r.pv} → ${r.pv_apres}`, eclats: `${r.eclats_debut} → ${r.eclats}`, niveau: r.niveau, phase: r.phase,
              plateau: r.plateau.map((u) => UNITS[u.id].nom + (u.rang > 1 ? ' ' + ['', '', 'verni', 'doré'][u.rang] : '')).join(', '),
              bonus: Object.entries(r.bonus).map(([k, l]) => `${k} ${l}`).join(', '),
              journal: r.journal.map((x) => x.t),
              combat: c ? `${c.vainqueur === me ? 'victoire' : c.vainqueur === null ? 'égalité' : 'défaite'} contre ${g.joueurs[adv].nom}${c.fantome ? ' (fantôme)' : ''}` : null,
            };
          }),
          replay: url(g.id),
        };
      }
    }
    throw new UserError('Outil inconnu.');
  }

  async function fetch(request) {
    const u = new URL(request.url);
    const p = u.pathname;
    try {
      if (p === '/' && request.method === 'GET') return html(landingPage());
      const pm = p.match(/^\/p\/([a-z0-9]+)$/);
      if (pm) return html(gamePage(pm[1]));
      const mcp = p.match(/^\/mcp\/([A-Za-z0-9_]+)$/);
      if (mcp) {
        const coach = await store.get('coach:' + mcp[1]);
        if (!coach) return json({ error: 'Clé inconnue' }, 401);
        return handleMcp(request, coach, api);
      }
      if (p === '/api/catalogue') return json({ unites: UNITS, matieres: MATIERES, metiers: METIERS });
      if (p === '/api/maison') return json(HOUSE.map((h) => ({ key: h.key, nom: h.brain.nom, md: h.md })));
      if (p === '/api/valider' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const { brain, errors, warnings } = parseBrain(body.md);
        return json({ ok: !errors.length, nom: brain.nom, erreurs: errors, avertissements: warnings });
      }
      if (p === '/api/partie' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const seed = hashSeed(Date.now(), Math.random());
        let lobby;
        if (body.md) {
          const { brain, errors } = parseBrain(body.md);
          if (errors.length) throw new UserError('Cerveau refusé : ' + errors.join(' ; '));
          lobby = shuffle([{ nom: brain.nom, md: body.md, brain, auteur: 'humain' }, ...houseEntries(5, seed)], seed);
        } else lobby = shuffle(HOUSE.map((h) => ({ nom: h.brain.nom, md: h.md, brain: h.brain, auteur: 'maison' })), seed);
        const g = play(lobby, seed);
        await saveGame(g);
        return json({ id: g.id });
      }
      if (p === '/api/coach' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const cle = 'ct_' + randomId(24);
        const coach = { cle, id: randomId(10), nom: cleanName(body.nom, 'Coach ' + randomId(3)), cree: Date.now(), cerveaux: [] };
        await store.put('coach:' + cle, coach);
        await store.put('coachs', [...((await store.get('coachs')) || []), cle]);
        return json({ cle, nom: coach.nom, mcp_url: `${publicUrl || u.origin}/mcp/${cle}` });
      }
      if (p === '/api/coachs' && local) {
        const out = [];
        for (const cle of (await store.get('coachs')) || []) {
          const c = await store.get('coach:' + cle);
          if (c) out.push({ nom: c.nom, cle, mcp_url: `${publicUrl || u.origin}/mcp/${cle}`, stdio_script: stdioScript, cerveaux: (c.cerveaux || []).length });
        }
        return json(out);
      }
      if (p === '/api/recents') {
        const out = [];
        for (const id of ((await store.get('recents')) || []).slice(0, 12)) {
          const g = await store.get('partie:' + id);
          if (g) out.push({ id, cree: g.cree, tours: g.result.tours.length, gagnant: g.joueurs[g.result.classement[0]].nom, joueurs: g.joueurs.map((j) => j.nom) });
        }
        return json(out);
      }
      const am = p.match(/^\/api\/p\/([a-z0-9]+)$/);
      if (am) {
        const g = await getGame(am[1]);
        return json({ id: g.id, cree: g.cree, joueurs: g.joueurs.map(({ md, ...j }) => ({ ...j, philosophie: parseBrain(md).brain.philosophie })), result: g.result });
      }
      const cm = p.match(/^\/api\/p\/([a-z0-9]+)\/combat\/(\d+)\/(\d+)$/);
      if (cm) {
        const g = await getGame(cm[1]);
        const r = replayCombat(g.result, Number(cm[2]), Number(cm[3]));
        if (!r) throw new UserError('Combat introuvable.', 404);
        return json(r);
      }
      const bm = p.match(/^\/api\/p\/([a-z0-9]+)\/cerveau\/(\d)$/);
      if (bm) {
        const g = await getGame(bm[1]);
        const j = g.joueurs[Number(bm[2])];
        if (!j) throw new UserError('Joueur introuvable.', 404);
        return new Response(j.md, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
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
  return { get: async (k) => (m.has(k) ? structuredClone(m.get(k)) : undefined), put: async (k, v) => { m.set(k, structuredClone(v)); } };
}
