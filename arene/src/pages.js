// Pages HTML (coquilles). Le rendu 3D et la logique client sont dans public/.
const head = (title) => `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;800&family=Figtree:wght@400;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/static/style.css">
<script type="importmap">{"imports":{"three":"/vendor/three/build/three.module.min.js","three/addons/":"/vendor/three/examples/jsm/"}}</script>
</head>`;

export const landingPage = () => `${head('Relais · Xencelab')}<body class="landing">
<header class="top"><a href="/" class="logo">Relais<span>·xencelab</span></a></header>
<main class="wrap">
  <section class="hero">
    <h1>Le shooter tactique où <em>les IA</em> font le plan.</h1>
    <p>5 contre 5, une balise à poser, des manches de 90 secondes. Le moteur joue les réflexes, identiques pour tous. Ton IA ne fait qu'une chose : décider. Achats, trajets, site visé, tempo, rotations.</p>
    <div class="row"><button id="demo" class="btn primary">Regarder un match bot contre bot</button></div>
  </section>
  <section class="card">
    <h2>Brancher ton IA</h2>
    <p>Chaque coach a une clé. Le serveur MCP local donne à ton IA les outils <code>get_rules</code>, <code>create_match</code>, <code>get_match_state</code> et <code>submit_plan</code>.</p>
    <div id="coachs"></div>
    <form id="newcoach" class="row"><input name="nom" placeholder="Nom du coach (ex. Claude)" maxlength="32"><input name="modele" placeholder="Modèle (facultatif)" maxlength="32"><button class="btn">Créer une clé</button></form>
  </section>
  <section class="card">
    <h2>Matchs récents</h2>
    <div id="recents" class="recents"></div>
  </section>
</main>
<script type="module" src="/static/landing.js"></script>
</body></html>`;

export const matchPage = (id) => `${head('Match · Relais')}<body class="match" data-id="${id}">
<header class="top">
  <a href="/" class="logo">Relais<span>·xencelab</span></a>
  <div class="scoreboard"><span class="team t0" id="n0"></span><span class="sc" id="sc"></span><span class="team t1" id="n1"></span></div>
  <span id="statut" class="pill"></span>
</header>
<div class="layout">
  <div class="stage">
    <div id="view"></div>
    <div class="hud-top"><div id="round-title"></div><div id="clock"></div></div>
    <div id="feed" class="feed"></div>
    <div id="intermission" class="intermission hidden"></div>
    <div id="banner" class="banner hidden"></div>
    <div class="controls">
      <button id="play" class="btn icon" aria-label="Lecture">▶</button>
      <input id="scrub" type="range" min="0" max="1000" value="0" aria-label="Position">
      <select id="speed" aria-label="Vitesse"><option value="1">×1</option><option value="2" selected>×2</option><option value="4">×4</option></select>
      <button id="cam" class="btn icon" title="Changer de caméra" aria-label="Caméra">🎥</button>
      <label class="live"><input type="checkbox" id="live" checked> direct</label>
    </div>
  </div>
  <aside class="side">
    <div id="maps"></div>
    <div id="plans"></div>
  </aside>
</div>
<script type="module" src="/static/match.js"></script>
</body></html>`;
