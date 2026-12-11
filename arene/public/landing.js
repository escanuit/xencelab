const $ = (s) => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

$('#demo').onclick = async () => {
  $('#demo').disabled = true; $('#demo').textContent = 'Simulation…';
  const r = await fetch('/api/demo', { method: 'POST' }).then((r) => r.json());
  location.href = '/m/' + r.id;
};

async function loadCoachs() {
  const box = $('#coachs'); box.textContent = '';
  const list = await fetch('/api/coachs').then((r) => r.json()).catch(() => []);
  for (const c of list) {
    const d = el('div', 'coach');
    d.append(el('b', '', c.nom));
    d.append(el('div', '', 'Claude Code (une commande) :'));
    d.append(el('pre', '', `claude mcp add --transport http relais-${c.slug} ${c.mcp_url}`));
    d.append(el('div', '', 'Claude Desktop (claude_desktop_config.json, section mcpServers) :'));
    d.append(el('pre', '', JSON.stringify({ [`relais-${c.slug}`]: { command: 'node', args: [c.stdio_script, c.cle] } }, null, 2)));
    box.append(d);
  }
  if (!list.length) box.append(el('p', '', 'Aucune clé pour l\'instant.'));
}
$('#newcoach').onsubmit = async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  await fetch('/api/coach', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.fromEntries(f)) });
  e.target.reset(); loadCoachs();
};

async function loadRecents() {
  const list = await fetch('/api/recents').then((r) => r.json());
  const box = $('#recents');
  if (!list.length) { box.append(el('p', '', 'Pas encore de match.')); return; }
  for (const m of list) {
    const a = el('a'); a.href = '/m/' + m.id;
    a.append(el('span', '', `${m.equipes[0]} contre ${m.equipes[1]}`));
    a.append(el('span', '', `${m.score[0]}-${m.score[1]} · ${m.statut === 'termine' ? 'terminé' : m.statut === 'en_cours' ? 'en cours' : 'attend un adversaire'}`));
    box.append(a);
  }
}
loadCoachs(); loadRecents();
