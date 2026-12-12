const $ = (s) => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const COLORS = ['#46e3c8', '#ff5c8a', '#ffd166', '#a78bfa', '#5cc8ff', '#ff9f5c'];

async function post(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
  return r.json();
}

$('#demo').onclick = async (e) => {
  e.target.disabled = true; e.target.textContent = 'Les cortèges défilent…';
  const r = await post('/api/partie');
  location.href = '/p/' + r.id;
};

async function recents() {
  const list = await (await fetch('/api/recents')).json();
  const box = $('#recents');
  box.replaceChildren();
  if (!list.length) { box.append(el('p', 'muted', 'Aucune partie pour l\'instant. Lance la première.')); return; }
  for (const g of list) {
    const a = el('a', 'recent'); a.href = '/p/' + g.id;
    const dots = el('span', 'dots');
    g.joueurs.forEach((n, i) => { const d = el('i'); d.style.background = COLORS[i]; d.title = n; dots.append(d); });
    a.append(dots, el('b', null, g.gagnant), el('span', 'muted', ` l'emporte · ${g.tours} tours · ${new Date(g.cree).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`));
    box.append(a);
  }
}

async function maison() {
  const list = await (await fetch('/api/maison')).json();
  const box = $('#maison');
  box.append(el('span', 'muted', 'Partir de :'));
  list.forEach((b, i) => {
    const btn = el('button', 'chip', b.nom); btn.type = 'button';
    btn.onclick = () => { $('#md').value = b.md; $('#verdict').replaceChildren(); };
    box.append(btn);
    if (i === 0) $('#md').value = b.md.replace('# Forge lente', '# Mon cerveau');
  });
}

function verdict(r) {
  const v = $('#verdict'); v.replaceChildren();
  if (r.error) { v.append(el('p', 'bad', r.error)); return; }
  v.append(el('p', r.ok ? 'good' : 'bad', r.ok ? `« ${r.nom} » est lisible par le pilote.` : 'Le pilote ne peut pas lire ce cerveau :'));
  const ul = el('ul');
  for (const e of r.erreurs || []) ul.append(el('li', 'bad', e));
  for (const w of r.avertissements || []) ul.append(el('li', 'warn', w));
  if (ul.children.length) v.append(ul);
}
$('#valider').onclick = async () => verdict(await post('/api/valider', { md: $('#md').value }));
$('#jouer').onclick = async (e) => {
  const r = await post('/api/valider', { md: $('#md').value });
  if (!r.ok) return verdict(r);
  e.target.disabled = true; e.target.textContent = 'Partie en cours…';
  const g = await post('/api/partie', { md: $('#md').value });
  if (g.error) { e.target.disabled = false; e.target.textContent = 'Lancer une partie'; return verdict(g); }
  location.href = '/p/' + g.id;
};

async function coachs() {
  const r = await fetch('/api/coachs');
  if (!r.ok) return;
  const list = await r.json();
  const box = $('#coachs');
  for (const c of list) {
    const d = el('div', 'coach');
    d.append(el('b', null, `Clé « ${c.nom} »`));
    d.append(el('p', 'muted', 'Claude Code :'));
    d.append(el('code', 'cmd', `claude mcp add --transport http cortege http://localhost:4848/mcp/${c.cle}`));
    d.append(el('p', 'muted', 'Claude Desktop (claude_desktop_config.json) :'));
    d.append(el('code', 'cmd', JSON.stringify({ cortege: { command: 'node', args: [c.stdio_script, c.cle] } })));
    d.append(el('p', 'muted', 'Puis demande : « Écris-moi un cerveau pour Cortège et entraîne-le jusqu\'à battre les cerveaux maison. »'));
    box.append(d);
  }
}

recents(); maison(); coachs();
