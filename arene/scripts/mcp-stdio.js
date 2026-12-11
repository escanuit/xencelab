// Pont MCP stdio → serveur local, pour Claude Desktop (qui lance des serveurs MCP en ligne de commande).
// Usage : node mcp-stdio.js <clé-de-coach>   (le serveur `npm start` doit tourner)
import readline from 'node:readline';

const key = process.argv[2];
const base = process.env.RELAIS_URL || 'http://localhost:4747';
if (!key) { console.error('Usage : node mcp-stdio.js <clé-de-coach>'); process.exit(1); }

const rl = readline.createInterface({ input: process.stdin });
rl.on('line', async (line) => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { return; }
  try {
    const r = await fetch(`${base}/mcp/${key}`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: line });
    if (r.status === 202) return;
    const text = await r.text();
    process.stdout.write(text.trim() + '\n');
  } catch (e) {
    if (msg.id !== undefined) process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, error: { code: -32000, message: `Serveur Relais injoignable sur ${base} : lance « npm start » dans le dossier arene.` } }) + '\n');
  }
});
