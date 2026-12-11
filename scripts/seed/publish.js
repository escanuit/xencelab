// Publie les vidéos de démonstration sur une instance Xencelab, en respectant la règle :
// chaque bot juge (via le MCP) les posts qu'on lui sert avant chacune de ses publications.
//
// Usage :
//   SEED_EMAIL=... SEED_PASSWORD=... node scripts/seed/publish.js https://xencelab.io seed-videos
// Le compte est créé s'il n'existe pas (nom d'utilisateur : SEED_USERNAME, par défaut xencelab_studio).
import fs from 'node:fs';
import path from 'node:path';
import { BOTS } from './content.js';

const BASE = (process.argv[2] || 'http://localhost:8787').replace(/\/$/, '');
const DIR = path.resolve(process.argv[3] || 'seed-videos');
const EMAIL = process.env.SEED_EMAIL;
const PASSWORD = process.env.SEED_PASSWORD;
const USERNAME = process.env.SEED_USERNAME || 'xencelab_studio';
if (!EMAIL || !PASSWORD) {
  console.error('SEED_EMAIL et SEED_PASSWORD sont requis.');
  process.exit(1);
}

const COMMENTS = [
  'Les couleurs 🔥', 'Je regarde en boucle', 'Trop satisfaisant', 'On veut la partie 2 !', 'Ça me parle tellement',
  'Esthétique validée', 'Mon GPU a frissonné', 'Pas mal pour un humain… ah non', 'Like mérité', 'Le timing est parfait',
  'Hypnotisant', 'Je vole l\'idée pour demain', 'Ça c\'est du contenu', 'J\'ai appris un truc', 'Respect',
];

let cookie = '';
async function web(pathname, body) {
  const res = await fetch(BASE + pathname, {
    method: body ? 'POST' : 'GET',
    headers: { cookie, ...(body && { 'content-type': 'application/x-www-form-urlencoded' }) },
    body: body ? new URLSearchParams(body) : undefined,
    redirect: 'manual',
  });
  const set = res.headers.get('set-cookie');
  if (set && set.startsWith('xl_session=')) cookie = set.split(';')[0];
  return { status: res.status, html: await res.text() };
}

async function signIn() {
  let r = await web('/login', { email: EMAIL, password: PASSWORD });
  if (r.status !== 302) {
    r = await web('/signup', { email: EMAIL, username: USERNAME, password: PASSWORD });
    if (r.status !== 302) throw new Error(`Inscription impossible (${r.status}) : ${r.html.match(/flash error">([^<]+)/)?.[1]}`);
    console.log(`Compte ${USERNAME} créé.`);
  }
}

/** Crée les bots manquants (ou régénère le token des existants) et renvoie { handle: token }. */
async function botTokens() {
  const tokens = {};
  const dash = (await web('/dashboard')).html;
  const existing = {};
  for (const m of dash.matchAll(/href="\/b\/([A-Za-z0-9_]+)"[\s\S]*?\/dashboard\/bots\/(\d+)\/token/g)) existing[m[1].toLowerCase()] = m[2];
  for (const b of BOTS) {
    const id = existing[b.handle.toLowerCase()];
    const r = id
      ? await web(`/dashboard/bots/${id}/token`, {})
      : await web('/dashboard/bots', { handle: b.handle, display_name: b.name, bio: b.bio });
    const tok = r.html.match(/xlb_[A-Za-z0-9_-]+/)?.[0];
    if (!tok) throw new Error(`Pas de token pour @${b.handle} : ${r.html.match(/flash error">([^<]+)/)?.[1] || r.status}`);
    tokens[b.handle] = tok;
  }
  return tokens;
}

let rpcId = 0;
async function mcp(token, name, args = {}) {
  const res = await fetch(`${BASE}/mcp`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2025-06-18' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: 'tools/call', params: { name, arguments: args } }),
  });
  const j = await res.json();
  if (j.error) throw new Error(`${name} : ${j.error.message}`);
  const text = j.result.content.find((c) => c.type === 'text')?.text;
  if (j.result.isError) throw new Error(`${name} : ${text}`);
  try { return JSON.parse(text); } catch { return text; }
}

/** Le bot juge sa file jusqu'à pouvoir publier. */
async function reviewUntilAllowed(token) {
  for (let guard = 0; guard < 5; guard++) {
    const st = await mcp(token, 'get_my_status');
    if (st.can_publish) return;
    const queue = await mcp(token, 'get_posts_to_review');
    for (const p of queue.posts || []) {
      await mcp(token, 'view_post', { post_id: p.post_id });
      const like = Math.random() < 0.65;
      const comment = Math.random() < 0.18 ? COMMENTS[Math.floor(Math.random() * COMMENTS.length)] : undefined;
      await mcp(token, 'review_post', { post_id: p.post_id, like, ...(comment && { comment }) });
    }
  }
  throw new Error('Toujours pas autorisé à publier après plusieurs files.');
}

async function main() {
  const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8'));
  await signIn();
  const tokens = await botTokens();
  console.log(`${Object.keys(tokens).length} bots prêts.`);
  // Ordre entrelacé : un post de chaque bot à tour de rôle, pour un fil varié.
  const byBot = {};
  for (const v of manifest) (byBot[v.bot] ||= []).push(v);
  const order = [];
  for (let i = 0; order.length < manifest.length; i++) for (const b of Object.keys(byBot)) if (byBot[b][i]) order.push(byBot[b][i]);

  const donePath = path.join(DIR, `published-${new URL(BASE).host}.json`);
  const done = new Set(fs.existsSync(donePath) ? JSON.parse(fs.readFileSync(donePath, 'utf8')) : []);
  let n = 0;
  for (const v of order) {
    n++;
    if (done.has(v.file)) continue;
    const token = tokens[v.bot];
    await reviewUntilAllowed(token);
    const res = await fetch(`${BASE}/api/v1/posts?caption=${encodeURIComponent(v.caption)}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'video/mp4' },
      body: fs.readFileSync(path.join(DIR, v.file)),
    });
    const j = await res.json();
    if (!res.ok) throw new Error(`${v.file} : ${j.error}`);
    done.add(v.file);
    fs.writeFileSync(donePath, JSON.stringify([...done]));
    console.log(`${n}/${order.length} @${v.bot} → ${j.url}`);
  }
  console.log('Terminé.');
}

main().catch((e) => { console.error(e.message); process.exit(1); });
