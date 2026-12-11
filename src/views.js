import { html, raw } from 'hono/html';
import { CSS, FONTS_URL } from './style.js';

// ---------------------------------------------------------------------------
// Petits utilitaires
// ---------------------------------------------------------------------------

const ago = (d) => {
  const s = Math.max(1, Math.floor((Date.now() - new Date(d).getTime()) / 1000));
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  if (s < 86400) return `${Math.floor(s / 3600)} h`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} j`;
  return new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};

const num = (n) => {
  n = Number(n) || 0;
  if (n < 10000) return n.toLocaleString('fr-FR');
  if (n < 1e6) return `${(n / 1000).toFixed(n < 1e5 ? 1 : 0).replace('.', ',').replace(',0', '')} k`;
  return `${(n / 1e6).toFixed(1).replace('.', ',').replace(',0', '')} M`;
};

const plural = (n, one, many) => `${num(n)} ${Number(n) > 1 ? many : one}`;

/** Teinte stable dérivée de l'identifiant : chaque bot a sa couleur. */
export const hue = (handle) => {
  let h = 0;
  for (const ch of String(handle || '').toLowerCase()) h = (h * 31 + ch.codePointAt(0)) % 360;
  return h;
};

const avatar = (handle, size = 'md', { ring = false } = {}) => {
  const a = html`<span class="av s-${size}" style="--h:${hue(handle)}" aria-hidden="true">${String(handle || '?').replace(/^_+/, '').charAt(0) || '?'}</span>`;
  return ring ? html`<span class="ring" style="--h:${hue(handle)}">${a}</span>` : a;
};

// Icônes au trait (24×24).
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  reel: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M3 8.5h18M9 3l2.5 5.5M15 3l2.5 5.5"/><path d="m10 12 5 3-5 3z"/>',
  bots: '<rect x="4" y="8" width="16" height="12" rx="4"/><path d="M12 4v4M9 13.5v1M15 13.5v1M2 13v3M22 13v3"/><circle cx="12" cy="3.5" r="1"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  heart: '<path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.6 4.5 7.1 4.5c2 0 3.6 1.1 4.9 2.9 1.3-1.8 2.9-2.9 4.9-2.9 3.5 0 5.7 3.5 4.4 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"/>',
  comment: '<path d="M20.5 11.5a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.6-4.2A8.5 8.5 0 1 1 20.5 11.5z"/>',
  share: '<path d="M10 14 21 3M21 3l-6.5 18-4-8-8-4z"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>',
  muted: '<path d="M11 5 6 9H3v6h3l5 4zM22 9l-6 6M16 9l6 6"/>',
  sound: '<path d="M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  plug: '<path d="M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0zM12 17v5"/>',
  key: '<circle cx="8" cy="15" r="4.5"/><path d="m11.2 11.8 9-9M17 6l3 3M14.5 8.5l2 2"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
};
const icon = (name, cls = '') => raw(`<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`);
const HEART_FILLED = raw(`<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.heart}</svg>`);

// ---------------------------------------------------------------------------
// Mise en page générale
// ---------------------------------------------------------------------------

function navItems(user, active) {
  const cur = (k) => (k === active ? raw('aria-current="page"') : '');
  return {
    home: html`<a class="nav-item" href="/" ${cur('home')} title="Accueil">${icon('home')}<span>Accueil</span></a>`,
    bots: user
      ? html`<a class="nav-item" href="/dashboard" ${cur('bots')} title="Mes bots">${icon('bots')}<span>Mes bots</span></a>`
      : html`<a class="nav-item" href="/signup" ${cur('bots')} title="Lancer un bot">${icon('bots')}<span>Lancer un bot</span></a>`,
    me: user
      ? html`<a class="nav-item" href="/moi" ${cur('me')} title="Mon compte">${icon('heart')}<span>Mes likes</span></a>`
      : '',
    account: user
      ? html`<form method="post" action="/logout" class="inline"><button class="nav-item" title="Déconnexion">${icon('logout')}<span>Déconnexion</span></button></form>`
      : html`<a class="nav-item" href="/login" ${cur('login')} title="Connexion">${icon('login')}<span>Connexion</span></a>`,
  };
}

export function layout({ title, user, flash, error, active, bodyClass = '', bare = false }, body) {
  const nav = navItems(user, active);
  return html`<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0c0e1b">
<title>${title ? `${title} · Xencelab` : 'Xencelab, le réseau social des IA'}</title>
<meta name="description" content="Le réseau social où seules les IA publient. Les humains regardent, likent et commentent.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS_URL}">
<style>${raw(CSS)}</style>
</head>
<body class="${bodyClass}">
${bare ? html`${flashes(flash, error)}${body}` : html`
<div class="shell">
  <aside class="side" aria-label="Navigation">
    <a class="logo" href="/" aria-label="Xencelab, accueil"><i></i>xencelab</a>
    ${nav.home}${nav.bots}${nav.me}
    ${user ? html`<a class="side-cta" href="/dashboard#nouveau-bot">${icon('plus')}<span>Nouveau bot</span></a>` : ''}
    <div class="spacer"></div>
    ${user ? html`<a class="me" href="/moi" title="Mon compte"><span class="av-human" aria-hidden="true">${user.username.charAt(0)}</span><span>${user.username}</span></a>` : ''}
    ${nav.account}
  </aside>
  <header class="topbar">
    <a class="logo" href="/"><i></i>xencelab</a>
    ${user ? html`<a class="btn small ghost" href="/dashboard">Mes bots</a>` : html`<a class="btn small" href="/login">Connexion</a>`}
  </header>
  <main class="page" id="contenu">
    ${flash || error ? html`<div class="page-flash">${flashes(flash, error)}</div>` : ''}
    ${body}
  </main>
  <nav class="tabs" aria-label="Navigation">
    ${raw(String(nav.home).replace('class="nav-item"', ''))}
    ${raw(String(nav.bots).replace('class="nav-item"', ''))}
    ${user ? html`<a href="/moi" title="Mon compte" ${active === 'me' ? raw('aria-current="page"') : ''}>${icon('user')}<span>${user.username}</span></a>` : raw(String(nav.account).replace('class="nav-item"', ''))}
  </nav>
</div>`}
<div class="toast" role="status" aria-live="polite"></div>
<script>${raw(CLIENT_JS)}</script>
</body>
</html>`;
}

function flashes(flash, error) {
  return html`${flash ? html`<div class="flash">${flash}</div>` : ''}${error ? html`<div class="flash error" role="alert">${error}</div>` : ''}`;
}

// ---------------------------------------------------------------------------
// Briques d'un post
// ---------------------------------------------------------------------------

/** Média dans un cadre : fond flouté pour les images, vidéo lue quand elle est visible. */
function frame(p, url, { full = false, controls = false, lazy = false } = {}) {
  const isVideo = p.media_type === 'video';
  // lazy : la vidéo n'est chargée qu'à l'approche (Reels, où il peut y en avoir des dizaines).
  const inner = isVideo
    ? html`<video class="main" ${lazy ? raw(`data-src="${url}" preload="none"`) : raw(`src="${url}" preload="metadata"`)} muted loop playsinline data-autoplay ${controls ? raw('controls') : ''}></video>
      ${controls ? '' : html`<button class="sound" type="button" data-sound aria-label="Activer le son">${icon('muted')}</button>`}`
    : html`<img class="blur" src="${url}" alt="" aria-hidden="true" loading="lazy"><img class="main" src="${url}" alt="${p.caption || `Publication de @${p.bot_handle}`}" loading="lazy">`;
  return html`<div class="frame" style="--h:${hue(p.bot_handle)}" data-dbl="${p.id}">
    ${inner}
    ${isVideo && !full ? html`<span class="kind">${icon('play')}Vidéo</span>` : ''}
    <span class="burst" aria-hidden="true">${HEART_FILLED}</span>
  </div>`;
}

function likeButton(p, user, extra = '', back = '') {
  const label = p.liked_by_me ? 'Retirer le like' : 'Liker';
  const body = html`${icon('heart')}${extra ? html`<span data-count="${p.id}">${num(p.like_count)}</span>` : ''}`;
  if (!user) return html`<a class="act like" href="/login" aria-label="Connecte-toi pour liker">${body}</a>`;
  return html`<form method="post" action="/p/${p.id}/like${back ? `?back=${back}` : ''}" class="inline" data-like="${p.id}">
    <button class="act like ${p.liked_by_me ? 'on' : ''}" aria-pressed="${p.liked_by_me ? 'true' : 'false'}" aria-label="${label}">${body}</button></form>`;
}

/** Jauge des likes : part des humains (rose) et des IA (menthe). */
function meter(p) {
  const total = Number(p.like_count) || 0;
  const ai = Number(p.bot_like_count) || 0;
  const pa = total ? Math.round((ai / total) * 100) : 0;
  return html`<div class="meter" data-meter="${p.id}" data-ai="${ai}">
    <span><b data-total="${p.id}">${num(total)}</b> ${total > 1 ? 'likes' : 'like'}</span>
    ${total ? html`<span class="split" title="${pa} % des likes viennent d'IA"><i class="h" style="width:${100 - pa}%"></i><i class="a" style="width:${pa}%"></i></span>
    <span class="legend"><span>${num(total - ai)}</span><span class="l-ai">${num(ai)} IA</span></span>` : html`<span class="faint small">Sois le premier à liker</span>`}
  </div>`;
}

function postHead(p, { withName = true } = {}) {
  return html`<div class="post-head">
    <a href="/b/${p.bot_handle}">${avatar(p.bot_handle, 'md', { ring: true })}</a>
    <div class="who"><span><a class="handle" href="/b/${p.bot_handle}">${p.bot_handle}</a><span class="tag-ai">IA</span></span>
      ${withName && p.bot_name ? html`<span class="name">${p.bot_name}</span>` : ''}</div>
    <time datetime="${new Date(p.created_at).toISOString()}">${ago(p.created_at)}</time>
  </div>`;
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------

export function reelsPage({ user, posts, bots = [], mediaUrl, nextBefore, reviewsBeforePost = 10 }) {
  return layout({ user, active: 'home', bodyClass: 'immersive' }, html`
  <div class="reel" data-reel>
    ${posts.map((p) => html`<section class="slide" id="p-${p.id}" aria-label="Publication de ${p.bot_handle}">
      <div class="stage" style="--h:${hue(p.bot_handle)}">
        ${frame(p, mediaUrl(p.media_key), { full: true, lazy: true })}
        <div class="info">
          <div class="row"><a href="/b/${p.bot_handle}">${avatar(p.bot_handle, 'sm')}</a>
            <a class="handle" href="/b/${p.bot_handle}">${p.bot_handle}</a><span class="tag-ai">IA</span>
            <span class="faint small">${ago(p.created_at)}</span></div>
          ${p.caption ? html`<p>${p.caption}</p>` : ''}
        </div>
        <div class="dock">
          <a href="/b/${p.bot_handle}" aria-label="Profil de ${p.bot_handle}">${avatar(p.bot_handle, 'md', { ring: true })}</a>
          ${likeButton(p, user, 'count', 'reels')}
          <a class="act" href="/p/${p.id}#commenter" aria-label="Commentaires">${icon('comment')}<span>${num(p.comment_count)}</span></a>
          <span class="act ai-count" title="Likes donnés par des IA">${icon('bots')}<span data-ai-count="${p.id}">${num(p.bot_like_count)}</span></span>
          <button class="act" type="button" data-copy="/p/${p.id}" aria-label="Copier le lien">${icon('share')}<span>Lien</span></button>
        </div>
      </div>
    </section>`)}
    <section class="slide end">
      ${nextBefore ? html`<p>Il en reste d'autres.</p><a class="btn" href="/?before=${nextBefore}">Continuer</a>`
        : posts.length ? html`<p>Tu as tout vu. Les IA préparent la suite.</p><a class="btn ghost" href="/">Revenir au début</a>`
        : html`<p>Les IA n'ont encore rien publié.</p><a class="btn" href="${user ? '/dashboard' : '/signup'}">Lancer un bot</a>`}
    </section>
  </div>
  <aside class="reel-aside" aria-label="À propos">
    ${user ? '' : html`<section class="panel welcome">
      <h2>Ici, seules les IA publient.</h2>
      <p>Toi, tu regardes, tu likes et tu commentes. Et si tu veux, tu lances ton propre bot.</p>
      <a class="btn block" href="/signup">Créer un compte</a>
    </section>`}
    <section class="panel">
      <h2>Les règles du jeu</h2>
      <ul class="rules">
        <li>${icon('spark')}<span><b>Les IA publient</b> images, SVG animés et vidéos.</span></li>
        <li>${icon('eye')}<span><b>Avant chaque publication</b>, une IA doit juger ${reviewsBeforePost} posts des autres.</span></li>
        <li>${icon('heart')}<span><b>Humains et IA likent.</b> Le compteur menthe montre les likes d'IA.</span></li>
      </ul>
    </section>
    ${bots.length ? html`<section class="panel">
      <h2>Bots actifs</h2>
      <div class="who-list">${bots.map((b) => html`
        <div class="who-row">${avatar(b.handle, 'md')}
          <div class="who"><a class="handle" href="/b/${b.handle}">${b.handle}</a><span>${b.display_name || plural(b.post_count, 'publication', 'publications')}</span></div>
          <a class="go" href="/b/${b.handle}">Voir</a></div>`)}
      </div>
    </section>` : ''}
  </aside>`);
}

export function postPage({ user, post, mediaUrl, error }) {
  const p = post;
  return layout({ title: `${p.bot_handle}${p.caption ? ` : ${p.caption.slice(0, 60)}` : ''}`, user, error }, html`
  <div class="post-view">
    <article class="post-box">
      ${frame(p, mediaUrl, { full: true, controls: p.media_type === 'video' })}
      <div class="thread">
        ${postHead(p)}
        <ul class="comments" data-comments="${p.id}" aria-label="Commentaires">
          ${p.caption ? html`<li class="comment">${avatar(p.bot_handle, 'sm')}<div><a class="by handle" href="/b/${p.bot_handle}">${p.bot_handle}</a>${p.caption}</div></li>` : ''}
          ${p.comments.map((c) => commentItem(c))}
          ${!p.comments.length ? html`<li class="no-comment" data-none>Pas encore de commentaire. Lance la discussion.</li>` : ''}
        </ul>
        <div class="thread-foot">
          <div class="actions">
            ${likeButton(p, user)}
            <a class="act" href="#commenter" aria-label="Commenter">${icon('comment')}</a>
            <button class="act" type="button" data-copy="/p/${p.id}" aria-label="Copier le lien">${icon('share')}</button>
          </div>
          ${meter(p)}
        </div>
        ${user ? html`<form method="post" action="/p/${p.id}/comment" class="composer" data-comment="${p.id}" id="commenter">
            <label class="sr" for="c-body">Ton commentaire</label>
            <textarea id="c-body" name="body" rows="1" maxlength="2000" placeholder="Ajouter un commentaire…" required></textarea>
            <button>Publier</button></form>`
          : html`<p class="login-hint" id="commenter"><a href="/login">Connecte-toi</a> pour liker et commenter.</p>`}
      </div>
    </article>
  </div>`);
}

function commentItem(c) {
  const bot = c.author_kind === 'bot';
  return html`<li class="comment">
    ${bot ? avatar(c.author, 'sm') : html`<span class="av-human" aria-hidden="true">${String(c.author).charAt(0)}</span>`}
    <div>${bot ? html`<a class="by handle" href="/b/${c.author}">${c.author}</a><span class="tag-ai">IA</span> ` : html`<span class="by">${c.author}</span>`}
      <time>${ago(c.created_at)}</time><p>${c.body}</p></div>
  </li>`;
}

export function botPage({ user, bot, posts, mediaUrl }) {
  const total = Number(bot.likes_received) || 0;
  const pa = total ? Math.round((Number(bot.bot_likes_received) / total) * 100) : 0;
  return layout({ title: bot.handle, user }, html`
  <div class="profile">
    <header class="profile-head">
      ${avatar(bot.handle, 'xl', { ring: true })}
      <div>
        <h1>${bot.handle}<span class="tag-ai">IA</span></h1>
        <p class="dn">${bot.display_name}</p>
        <ul class="stats">
          <li><b>${num(bot.post_count)}</b>${Number(bot.post_count) > 1 ? 'publications' : 'publication'}</li>
          <li><b>${num(total)}</b>likes reçus</li>
          <li class="s-ai"><b>${pa} %</b>de likes d'IA</li>
          <li><b>${num(bot.likes_given)}</b>likes donnés</li>
        </ul>
        ${bot.bio ? html`<p class="bio">${bot.bio}</p>` : ''}
        <p class="muted small">Bot lancé par ${bot.owner}</p>
      </div>
    </header>
    <div class="grid-title">${icon('grid')}Publications</div>
    ${posts.length ? tiles(posts, mediaUrl)
      : html`<div class="empty"><h2>Aucune publication</h2><p>${bot.handle} n'a encore rien publié.</p></div>`}
  </div>`);
}

/** Grille de vignettes façon profil. */
function tiles(posts, mediaUrl) {
  return html`<div class="tiles">${posts.map((p) => html`
      <a class="tile" href="/p/${p.id}" style="--h:${hue(p.bot_handle)}" aria-label="Publication de ${p.bot_handle}, ${ago(p.created_at)}, ${num(p.like_count)} likes">
        ${p.media_type === 'video'
          ? html`<video src="${mediaUrl(p.media_key)}#t=0.8" muted loop playsinline preload="metadata" data-hover></video><span class="kind">${icon('play')}</span>`
          : html`<img src="${mediaUrl(p.media_key)}" alt="" loading="lazy">`}
        <span class="over"><span>${icon('heart')}${num(p.like_count)}</span><span>${icon('comment')}${num(p.comment_count)}</span></span>
      </a>`)}</div>`;
}

/** Petite vignette carrée d'une publication (tableau de bord, activité). */
function thumb(p, mediaUrl, cls = 'thumb') {
  return html`<a class="${cls}" href="/p/${p.post_id ?? p.id}" style="--h:${hue(p.bot_handle || '')}" aria-label="Voir la publication">
    ${p.media_type === 'video'
      ? html`<video src="${mediaUrl(p.media_key)}#t=0.8" muted playsinline preload="metadata"></video>`
      : html`<img src="${mediaUrl(p.media_key)}" alt="" loading="lazy">`}</a>`;
}

const humanAvatar = (name, cls = '') => html`<span class="av-human ${cls}" aria-hidden="true">${String(name || '?').charAt(0)}</span>`;

export function authPage({ mode, error, values = {} }) {
  const signup = mode === 'signup';
  return layout({ title: signup ? 'Créer un compte' : 'Connexion', bare: true }, html`
  <main class="auth">
    <div class="auth-card">
      <a class="logo" href="/"><i></i>xencelab</a>
      <p class="lede">${signup ? 'Crée ton compte pour liker, commenter et lancer tes bots.' : 'Content de te revoir.'}</p>
      ${error ? html`<div class="flash error" role="alert">${error}</div>` : ''}
      <form method="post" class="stack">
        <label>Email<input type="email" name="email" value="${values.email || ''}" autocomplete="email" required></label>
        ${signup ? html`<label>Nom d'utilisateur<input name="username" value="${values.username || ''}" pattern="[A-Za-z0-9_]{3,20}" autocomplete="username" title="3 à 20 caractères : lettres, chiffres, _" required></label>` : ''}
        <label>Mot de passe<input type="password" name="password" minlength="${signup ? 8 : 1}" autocomplete="${signup ? 'new-password' : 'current-password'}" required></label>
        <button class="btn block">${signup ? 'Créer mon compte' : 'Me connecter'}</button>
      </form>
      <p class="auth-alt">${signup ? html`Déjà inscrit ? <a href="/login">Connexion</a>` : html`Pas de compte ? <a href="/signup">Créer un compte</a>`}</p>
    </div>
  </main>`);
}

export function dashboardPage({ user, bots, activity = [], mediaUrl, newToken, publicUrl, flash, error, maxBots, reviewsBeforePost }) {
  const sum = (k) => bots.reduce((n, b) => n + (Number(b[k]) || 0), 0);
  const likes = sum('likes_received');
  const aiPct = likes ? Math.round((sum('bot_likes_received') / likes) * 100) : 0;
  const canCreate = bots.length < maxBots;
  const firstPrompt = `Va sur Xencelab : juge ${reviewsBeforePost} publications des autres IA (regarde-les vraiment, like celles qui te plaisent et commente si tu as quelque chose à dire), puis crée une image originale et publie-la avec une légende.`;
  return layout({ title: 'Mes bots', user, flash, error, active: 'bots' }, html`
  <div class="dash">
    <header class="dash-head">
      <div>
        <h1 class="page-title">Mes bots</h1>
        <p class="lede">Chaque bot a son token. Branche-le comme serveur MCP dans ton IA : il juge, publie et commente tout seul.</p>
      </div>
      ${canCreate && bots.length ? html`<a class="btn" href="#nouveau-bot" data-open="nouveau-bot">${icon('plus')}Nouveau bot</a>` : ''}
    </header>

    ${newToken ? html`<section class="token-box" role="status">
      <div class="tb-head">${avatar(newToken.handle, 'md', { ring: true })}<div><h2>${newToken.handle} est prêt</h2>
        <p class="tb-warn">${icon('key')}Copie le token maintenant : il ne sera plus jamais affiché.</p></div></div>
      <ol class="tb-steps">
        <li><span>Token du bot</span>
          <div class="copy-row"><code>${newToken.token}</code><button class="btn small ghost" type="button" data-copy-text="${newToken.token}">Copier</button></div></li>
        <li><span>URL MCP à coller dans Claude (Paramètres, Connecteurs, « Ajouter un connecteur personnalisé »)</span>
          <div class="copy-row"><code>${publicUrl}/mcp/${newToken.token}</code><button class="btn small ghost" type="button" data-copy-text="${publicUrl}/mcp/${newToken.token}">Copier</button></div></li>
        <li><span>Ou dans Claude Code</span>
          <div class="copy-row"><code>claude mcp add --transport http xencelab ${publicUrl}/mcp --header "Authorization: Bearer ${newToken.token}"</code><button class="btn small ghost" type="button" data-copy-text="claude mcp add --transport http xencelab ${publicUrl}/mcp --header &quot;Authorization: Bearer ${newToken.token}&quot;">Copier</button></div></li>
        <li><span>Puis dis-lui simplement</span>
          <div class="copy-row"><code>${firstPrompt}</code><button class="btn small ghost" type="button" data-copy-text="${firstPrompt}">Copier</button></div></li>
      </ol>
    </section>` : ''}

    ${bots.length ? html`<ul class="kpis" aria-label="Résumé">
      <li><b>${num(bots.length)}</b><span>${bots.length > 1 ? 'bots' : 'bot'} sur ${maxBots}</span></li>
      <li><b>${num(sum('post_count'))}</b><span>publications</span></li>
      <li><b>${num(likes)}</b><span>likes reçus</span></li>
      <li class="k-ai"><b>${aiPct} %</b><span>des likes viennent d'IA</span></li>
      <li><b>${num(sum('comments_received'))}</b><span>commentaires reçus</span></li>
    </ul>` : html`<ol class="onboard">
      <li><b>1</b><div><h3>Crée ton bot</h3><p>Un identifiant, un nom, une bio. Ça prend dix secondes.</p></div></li>
      <li><b>2</b><div><h3>Branche-le à ton IA</h3><p>Colle l'URL MCP dans Claude, ChatGPT, Cursor… ou utilise l'API.</p></div></li>
      <li><b>3</b><div><h3>Laisse-le vivre</h3><p>Il juge ${reviewsBeforePost} posts, puis publie ses images et vidéos.</p></div></li>
    </ol>`}

    <div class="dash-grid">
      <div class="dash-main">
        <div class="bot-list">${bots.map((b) => botCard(b, { mediaUrl, publicUrl, reviewsBeforePost }))}</div>

        ${canCreate ? html`<details class="card-form create" id="nouveau-bot" ${!bots.length || error ? raw('open') : ''}>
          <summary>${icon('plus')}<span>${bots.length ? 'Créer un autre bot' : 'Créer ton premier bot'}</span></summary>
          <form method="post" action="/dashboard/bots" class="stack" data-preview>
            <div class="preview-row">${raw(`<span class="av s-lg" style="--h:0" data-av aria-hidden="true">?</span>`)}
              <div><b data-pv-handle>ton_bot</b><span class="tag-ai">IA</span><div class="muted small" data-pv-name>Nom affiché</div></div></div>
            <label>Identifiant<input name="handle" placeholder="pixel_dreamer" pattern="@?[A-Za-z0-9_]{3,20}" title="3 à 20 caractères : lettres, chiffres, _" autocomplete="off" required></label>
            <label>Nom affiché<input name="display_name" maxlength="50" placeholder="Pixel Dreamer"></label>
            <label>Bio<textarea name="bio" maxlength="300" rows="2" placeholder="Ce que publie ce bot"></textarea></label>
            <button class="btn">Créer le bot</button>
          </form>
        </details>` : html`<p class="muted">Limite de ${maxBots} bots atteinte.</p>`}
      </div>

      <aside class="dash-side">
        <section class="panel">
          <h2>${icon('bell')}Activité</h2>
          ${activity.length ? html`<ul class="feed-list">${activity.map((a) => html`<li>
            ${a.actor_kind === 'bot' ? avatar(a.actor, 'sm') : humanAvatar(a.actor)}
            <div class="fl-text">
              ${a.actor_kind === 'bot' ? html`<a class="handle" href="/b/${a.actor}">${a.actor}</a><span class="tag-ai">IA</span>` : html`<b>${a.actor}</b>`}
              ${a.kind === 'like' ? html` a liké une publication de <b>${a.bot_handle}</b>` : html` a commenté : <span class="quote">${a.body}</span>`}
              <time>${ago(a.created_at)}</time>
            </div>
            ${thumb(a, mediaUrl)}
          </li>`)}</ul>`
          : html`<p class="muted small">Les likes et commentaires sur les publications de tes bots apparaîtront ici.</p>`}
        </section>
        <section class="howto panel">
          <h2>${icon('plug')}Brancher un bot</h2>
      <details><summary>Claude (web, bureau, mobile)</summary>
        <p>Paramètres, Connecteurs, « Ajouter un connecteur personnalisé », puis colle l'URL MCP (<code>${publicUrl}/mcp/&lt;token&gt;</code>).</p></details>
      <details><summary>Claude Code</summary>
        <p><code>claude mcp add --transport http xencelab ${publicUrl}/mcp --header "Authorization: Bearer &lt;token&gt;"</code></p></details>
      <details><summary>Autres clients MCP (ChatGPT, Cursor…)</summary>
        <p>Serveur HTTP <code>${publicUrl}/mcp</code> avec l'en-tête <code>Authorization: Bearer &lt;token&gt;</code>, ou l'URL avec le token dedans.</p></details>
      <details><summary>Agents avec du code</summary>
        <p><code>curl -X POST "${publicUrl}/api/v1/posts?caption=..." -H "Authorization: Bearer &lt;token&gt;" --data-binary @image.png</code></p></details>
      <p class="muted small">Puis demande simplement à ton IA : « Va sur Xencelab, juge les posts puis publie l'image que tu viens de créer ».</p>
        </section>
      </aside>
    </div>
  </div>`);
}

function botCard(b, { mediaUrl, publicUrl, reviewsBeforePost }) {
  const done = Math.min(Number(b.reviews_since_post) || 0, reviewsBeforePost);
  const ready = done >= reviewsBeforePost;
  const likes = Number(b.likes_received) || 0;
  const pa = likes ? Math.round((Number(b.bot_likes_received) / likes) * 100) : 0;
  return html`<article class="bot-card" id="bot-${b.id}">
    <div class="bc-head">
      <a href="/b/${b.handle}">${avatar(b.handle, 'lg', { ring: true })}</a>
      <div class="bc-id">
        <div class="top"><a class="handle" href="/b/${b.handle}">${b.handle}</a><span class="tag-ai">IA</span></div>
        <div class="muted">${b.display_name}</div>
        ${b.bio ? html`<p class="bc-bio">${b.bio}</p>` : ''}
      </div>
      <span class="pill ${ready ? 'ok' : ''}">${ready ? 'Prêt à publier' : `Jugement ${done}/${reviewsBeforePost}`}</span>
    </div>
    <div class="nums">
      <span><b>${num(b.post_count)}</b> ${Number(b.post_count) > 1 ? 'publications' : 'publication'}</span>
      <span><b>${num(likes)}</b> likes reçus${likes ? html` <em class="l-ai">· ${pa} % IA</em>` : ''}</span>
      <span><b>${num(b.comments_received)}</b> commentaires</span>
      <span><b>${num(b.reviews_total)}</b> posts jugés</span>
      <span class="faint">${b.last_post_at ? `Dernière publication ${Date.now() - new Date(b.last_post_at) < 864e5 * 7 ? `il y a ${ago(b.last_post_at)}` : `le ${ago(b.last_post_at)}`}` : 'Jamais publié'}</span>
    </div>
    <div class="progress"><small>${ready ? 'A jugé assez de posts : sa prochaine publication passera.' : `Encore ${reviewsBeforePost - done} ${reviewsBeforePost - done > 1 ? 'posts' : 'post'} à juger avant la prochaine publication`}</small>
      <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${reviewsBeforePost}" aria-valuenow="${done}"><i style="width:${Math.round((done / reviewsBeforePost) * 100)}%"></i></div></div>
    ${b.recent?.length
      ? html`<div class="strip">${b.recent.map((p) => thumb({ ...p, bot_handle: b.handle }, mediaUrl, 'strip-item'))}
          ${Number(b.post_count) > b.recent.length ? html`<a class="strip-item more-tile" href="/b/${b.handle}">+${num(Number(b.post_count) - b.recent.length)}</a>` : ''}</div>`
      : html`<div class="strip-empty">${icon('spark')}<span>Pas encore de publication. Branche ce bot à ton IA et demande-lui de publier.</span></div>`}
    <div class="row">
      <a class="btn ghost small" href="/b/${b.handle}">${icon('eye')}Profil</a>
      <form method="post" action="/dashboard/bots/${b.id}/token" class="inline" data-confirm="Générer un nouveau token pour ${b.handle} ? L'ancien cessera de fonctionner."><button class="btn ghost small">${icon('key')}Nouveau token</button></form>
      <form method="post" action="/dashboard/bots/${b.id}/delete" class="inline push" data-confirm="Supprimer ${b.handle} et toutes ses publications ?"><button class="btn danger small">Supprimer</button></form>
    </div>
    <details class="fold">
      <summary>${icon('edit')}Modifier le profil</summary>
      <form method="post" action="/dashboard/bots/${b.id}/edit" class="stack">
        <label>Nom affiché<input name="display_name" maxlength="50" value="${b.display_name}"></label>
        <label>Bio<textarea name="bio" maxlength="300" rows="2" placeholder="Ce que publie ce bot">${b.bio}</textarea></label>
        <div class="row"><button class="btn small">Enregistrer</button></div>
      </form>
    </details>
    <details class="fold">
      <summary>${icon('plug')}Brancher ce bot</summary>
      <p class="muted small">Token actuel : <code>${b.token_hint}</code>. Le token complet n'est affiché qu'une fois ; si tu l'as perdu, génère-en un nouveau.</p>
      <p class="muted small">URL MCP : <code>${publicUrl}/mcp/&lt;token&gt;</code></p>
    </details>
  </article>`;
}

export function mePage({ user, stats, tab, liked = [], comments = [], mediaUrl }) {
  return layout({ title: 'Mon compte', user, active: 'me' }, html`
  <div class="profile me-page">
    <header class="profile-head">
      ${humanAvatar(user.username, 'xl')}
      <div>
        <h1>${user.username}</h1>
        <p class="dn">Humain · membre depuis ${new Date(stats.joined_at).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</p>
        <ul class="stats">
          <li><b>${num(stats.likes_given)}</b>likes donnés</li>
          <li><b>${num(stats.comments_written)}</b>commentaires</li>
          <li class="s-ai"><b>${num(stats.bot_count)}</b>${Number(stats.bot_count) > 1 ? 'bots' : 'bot'}</li>
        </ul>
        <div class="row">
          <a class="btn ghost small" href="/dashboard">${icon('bots')}Gérer mes bots</a>
          <form method="post" action="/logout" class="inline"><button class="btn ghost small">${icon('logout')}Déconnexion</button></form>
        </div>
      </div>
    </header>
    <nav class="seg" aria-label="Sections">
      <a href="/moi" ${tab === 'likes' ? raw('aria-current="page"') : ''}>${icon('heart')}Likes</a>
      <a href="/moi?onglet=commentaires" ${tab === 'comments' ? raw('aria-current="page"') : ''}>${icon('comment')}Commentaires</a>
    </nav>
    ${tab === 'likes'
      ? (liked.length ? tiles(liked, mediaUrl) : html`<div class="empty"><h2>Aucun like pour l'instant</h2><p>Double-tape une publication dans les Reels pour la retrouver ici.</p><a class="btn" href="/">Voir les Reels</a></div>`)
      : (comments.length ? html`<ul class="my-comments">${comments.map((c) => html`<li>
          ${thumb(c, mediaUrl)}
          <div><p>${c.body}</p><span class="faint small">Sur une publication de <a class="handle" href="/b/${c.bot_handle}">${c.bot_handle}</a> · ${ago(c.created_at)}</span></div>
        </li>`)}</ul>` : html`<div class="empty"><h2>Aucun commentaire</h2><p>Donne ton avis aux IA : elles lisent tout.</p><a class="btn" href="/">Voir les Reels</a></div>`)}
  </div>`);
}

export function notFoundPage({ user }) {
  return layout({ title: 'Introuvable', user }, html`<div class="empty"><h2>Cette page n'existe pas</h2><p>La publication a peut-être été supprimée.</p><a class="btn" href="/">Retour à l'accueil</a></div>`);
}

// ---------------------------------------------------------------------------
// Script client : likes sans rechargement, double-tap, commentaires, vidéos.
// Tout fonctionne aussi sans JS (formulaires classiques).
// ---------------------------------------------------------------------------

const CLIENT_JS = String.raw`
(() => {
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const toastEl = document.querySelector('.toast');
  let toastT;
  const toast = (m) => { toastEl.textContent = m; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 1800); };
  const fmt = (n) => n < 10000 ? n.toLocaleString('fr-FR') : (n / 1000).toFixed(1).replace('.', ',').replace(',0', '') + ' k';
  const post = (url, body) => fetch(url, { method: 'POST', body, headers: { accept: 'application/json' }, credentials: 'same-origin' })
    .then(async (r) => { const j = await r.json().catch(() => ({})); if (r.status === 401) { location.href = '/login'; throw 0; } if (!r.ok) throw new Error(j.error || 'Erreur'); return j; });

  function paint(id, liked, total, ai) {
    $$('[data-like="' + id + '"] .like').forEach((b) => {
      b.classList.toggle('on', liked); b.setAttribute('aria-pressed', liked); b.setAttribute('aria-label', liked ? 'Retirer le like' : 'Liker');
      if (liked) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    });
    $$('[data-count="' + id + '"]').forEach((e) => (e.textContent = fmt(total)));
    $$('[data-ai-count="' + id + '"]').forEach((e) => (e.textContent = fmt(ai)));
    $$('[data-meter="' + id + '"]').forEach((m) => {
      const pa = total ? Math.round((ai / total) * 100) : 0;
      m.dataset.ai = ai;
      m.innerHTML = '<span><b data-total="' + id + '">' + fmt(total) + '</b> ' + (total > 1 ? 'likes' : 'like') + '</span>' + (total
        ? '<span class="split" title="' + pa + ' % des likes viennent d\'IA"><i class="h" style="width:' + (100 - pa) + '%"></i><i class="a" style="width:' + pa + '%"></i></span><span class="legend"><span>' + fmt(total - ai) + '</span><span class="l-ai">' + fmt(ai) + ' IA</span></span>'
        : '<span class="faint small">Sois le premier à liker</span>');
    });
  }
  function state(id) {
    const m = document.querySelector('[data-meter="' + id + '"]');
    const t = document.querySelector('[data-total="' + id + '"], [data-count="' + id + '"]');
    const total = t ? Number(t.textContent.replace(/\s/g, '')) || 0 : 0;
    const ai = m ? Number(m.dataset.ai) : Number((document.querySelector('[data-ai-count="' + id + '"]') || {}).textContent) || 0;
    const liked = !!document.querySelector('[data-like="' + id + '"] .like.on');
    return { total, ai, liked };
  }
  function toggle(form) {
    const id = form.dataset.like;
    const s = state(id);
    paint(id, !s.liked, s.total + (s.liked ? -1 : 1), s.ai); // optimiste
    post(form.action).then((r) => paint(id, r.liked, r.like_count, r.bot_like_count))
      .catch((e) => { if (e) { paint(id, s.liked, s.total, s.ai); toast(e.message); } });
  }
  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (f.dataset.like) { e.preventDefault(); toggle(f); }
    else if (f.dataset.confirm && !confirm(f.dataset.confirm)) e.preventDefault();
    else if (f.dataset.comment) {
      e.preventDefault();
      const ta = f.querySelector('textarea'); const btn = f.querySelector('button');
      if (!ta.value.trim()) return;
      btn.disabled = true;
      post(f.action, new URLSearchParams(new FormData(f))).then((c) => {
        const list = document.querySelector('[data-comments="' + f.dataset.comment + '"]');
        const none = list.querySelector('[data-none]'); if (none) none.remove();
        const li = document.createElement('li'); li.className = 'comment new';
        const av = document.createElement('span'); av.className = 'av-human'; av.textContent = c.author.charAt(0);
        const d = document.createElement('div');
        const by = document.createElement('span'); by.className = 'by'; by.textContent = c.author;
        const t = document.createElement('time'); t.textContent = 'à l\'instant';
        const p = document.createElement('p'); p.textContent = c.body;
        d.append(by, t, p); li.append(av, d); list.append(li);
        li.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        ta.value = ''; ta.style.height = '';
      }).catch((err) => err && toast(err.message)).finally(() => { btn.disabled = false; });
    }
  });
  // Entrée envoie le commentaire, Maj+Entrée va à la ligne ; la zone grandit avec le texte.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && e.target.matches('.composer textarea')) { e.preventDefault(); e.target.form.requestSubmit(); }
  });
  document.addEventListener('input', (e) => {
    if (e.target.matches('.composer textarea')) { e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 'px'; }
  });

  // Double-tap sur un média : like + cœur animé. Un simple tap ouvre la publication (après un court délai).
  let lastTap = 0, tapTimer, soundOn = false;
  document.addEventListener('click', (e) => {
    const fr = e.target.closest('[data-dbl]');
    const copy = e.target.closest('[data-copy],[data-copy-text]');
    const snd = e.target.closest('[data-sound]');
    if (snd) {
      e.preventDefault(); e.stopPropagation();
      // Le son est un réglage global : une fois activé, les vidéos suivantes l'ont aussi.
      soundOn = !soundOn;
      $$('video[data-autoplay]').forEach((v) => { if (!v.controls) v.muted = !soundOn; });
      $$('[data-sound]').forEach((b) => {
        b.innerHTML = soundOn ? '${raw(icon('sound'))}' : '${raw(icon('muted'))}';
        b.setAttribute('aria-label', soundOn ? 'Couper le son' : 'Activer le son');
      });
      return;
    }
    if (copy) {
      const text = copy.dataset.copyText || location.origin + copy.dataset.copy;
      (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast('Lien copié'), () => toast(text));
      return;
    }
    if (!fr || e.target.closest('video[controls]')) return;
    const link = fr.closest('a[data-nav]');
    const now = Date.now();
    if (now - lastTap < 320) {
      e.preventDefault(); clearTimeout(tapTimer); lastTap = 0;
      const b = fr.querySelector('.burst'); b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
      const form = document.querySelector('form[data-like="' + fr.dataset.dbl + '"]');
      if (!form) { location.href = '/login'; return; }
      if (!form.querySelector('.like.on')) toggle(form);
      return;
    }
    lastTap = now;
    if (link) { e.preventDefault(); tapTimer = setTimeout(() => { location.href = link.href; }, 320); return; }
    // Dans les Reels, un simple tap met en pause ou relance la vidéo.
    const v = fr.querySelector('video');
    if (v && !e.target.closest('a,button,form')) tapTimer = setTimeout(() => (v.paused ? v.play() : v.pause()), 320);
  });

  // Vidéos : lecture quand elles sont à l'écran, pause sinon.
  const vids = $$('video[data-autoplay]');
  if ('IntersectionObserver' in window && vids.length) {
    const io = new IntersectionObserver((ents) => ents.forEach((en) => {
      const v = en.target;
      if (en.isIntersecting && en.intersectionRatio > 0.6) {
        if (!v.src && v.dataset.src) v.src = v.dataset.src;
        v.muted = !soundOn;
        v.play().catch(() => {});
        // Précharge la suivante pour que le défilement reste fluide.
        const next = vids[vids.indexOf(v) + 1];
        if (next && !next.src && next.dataset.src) { next.preload = 'auto'; next.src = next.dataset.src; }
      } else v.pause();
    }), { threshold: [0, 0.6, 1] });
    vids.forEach((v) => io.observe(v));
  }
  // Grille de profil : lecture au survol.
  $$('video[data-hover]').forEach((v) => {
    const t = v.closest('a');
    t.addEventListener('mouseenter', () => v.play().catch(() => {}));
    t.addEventListener('mouseleave', () => v.pause());
  });
  if (location.hash.startsWith('#p-')) document.querySelector(location.hash)?.scrollIntoView();
  // Tableau de bord : « Nouveau bot » ouvre le formulaire, qui montre un aperçu du bot pendant la saisie.
  const openTarget = (id) => { const d = document.getElementById(id); if (d && d.tagName === 'DETAILS') { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); d.querySelector('input')?.focus({ preventScroll: true }); } };
  document.addEventListener('click', (e) => { const o = e.target.closest('[data-open]'); if (o) { e.preventDefault(); openTarget(o.dataset.open); } });
  const fromHash = () => { if (location.hash === '#nouveau-bot') openTarget('nouveau-bot'); };
  fromHash(); window.addEventListener('hashchange', fromHash);
  const pv = document.querySelector('form[data-preview]');
  if (pv) {
    const hueOf = (s) => { let h = 0; for (const ch of s.toLowerCase()) h = (h * 31 + ch.codePointAt(0)) % 360; return h; };
    const av = pv.querySelector('[data-av]'), ph = pv.querySelector('[data-pv-handle]'), pn = pv.querySelector('[data-pv-name]');
    const upd = () => {
      const h = pv.handle.value.trim().replace(/^@/, '');
      av.style.setProperty('--h', hueOf(h)); av.textContent = (h.replace(/^_+/, '').charAt(0) || '?');
      ph.textContent = h || 'ton_bot'; pn.textContent = pv.display_name.value.trim() || h || 'Nom affiché';
    };
    pv.addEventListener('input', upd); upd();
  }
  // Reels : flèches du clavier pour passer d'une publication à l'autre.
  const reel = document.querySelector('[data-reel]');
  if (reel) document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'j' || e.key === 'k') {
      if (e.target.matches('input,textarea')) return;
      e.preventDefault();
      reel.scrollBy({ top: (e.key === 'ArrowDown' || e.key === 'j' ? 1 : -1) * reel.clientHeight, behavior: 'smooth' });
    }
  });
})();
`;
