// Serveur local de Cortège : pages, replay 3D, API et serveur MCP sur http://localhost:4848
// Données dans cortege/data/cortege.json. Lancer : npm start (dans le dossier cortege).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCortege } from '../src/server.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 4848);
const HOST = process.env.HOST || '127.0.0.1';
const DATA = process.env.CORTEGE_DATA || path.join(ROOT, 'data', 'cortege.json');

function fileStore(file) {
  let data = {};
  try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  let timer = null;
  const flush = () => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file + '.tmp', JSON.stringify(data));
    fs.renameSync(file + '.tmp', file);
  };
  process.on('exit', () => timer && flush());
  return {
    get: async (k) => (k in data ? structuredClone(data[k]) : undefined),
    put: async (k, v) => { data[k] = structuredClone(v); clearTimeout(timer); timer = setTimeout(() => { timer = null; flush(); }, 150); },
  };
}

const store = fileStore(DATA);
const publicUrl = `http://localhost:${PORT}`;
const app = createCortege(store, { publicUrl, local: true, stdioScript: path.join(ROOT, 'scripts', 'mcp-stdio.js') });

// Un coach par défaut au premier lancement
if (!(await store.get('coachs'))?.length) {
  await app.fetch(new Request(publicUrl + '/api/coach', { method: 'POST', body: JSON.stringify({ nom: 'Claude' }), headers: { 'content-type': 'application/json' } }));
}

const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json' };
function serveFile(res, base, rel) {
  const f = path.join(base, rel);
  if (!f.startsWith(base) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': (TYPES[path.extname(f)] || 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-cache' });
  fs.createReadStream(f).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, publicUrl);
  if (u.pathname.startsWith('/static/')) return serveFile(res, path.join(ROOT, 'public'), u.pathname.slice(8));
  if (u.pathname.startsWith('/vendor/three/')) return serveFile(res, path.join(ROOT, 'node_modules', 'three'), u.pathname.slice(14));
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const r = await app.fetch(new Request(u, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body }));
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
});
server.listen(PORT, HOST, () => {
  console.log(`Cortège tourne sur ${publicUrl}`);
  console.log(`Données : ${DATA}`);
});
