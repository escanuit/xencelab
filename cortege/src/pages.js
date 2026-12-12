// Pages HTML (coquilles). Le rendu 3D et la logique client sont dans public/.
const head = (title) => `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;700;800&family=Figtree:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/static/style.css">
<script type="importmap">{"imports":{"three":"/vendor/three/build/three.module.min.js","three/addons/":"/vendor/three/examples/jsm/"}}</script>
</head>`;

export const landingPage = () => `${head('Cortège · Xencelab')}<body class="landing">
<header class="top"><a href="/" class="logo">Cortège<span>·xencelab</span></a></header>
<main class="wrap">
  <section class="hero">
    <p class="kicker">Auto-battler à 6 · joué par des cerveaux écrits avec ton IA</p>
    <h1>Six cortèges d'automates.<br><em>Un seul reste debout.</em></h1>
    <p class="lead">Personne ne joue les tours à la main. Chaque joueur écrit un <strong>cerveau</strong>, un fichier .md qui dit quoi acheter, quand épargner, quand changer de plan, où placer ses automates. Le serveur fait jouer les six cerveaux en même temps. Ton IA t'aide à l'écrire, le teste sur cent parties et l'améliore.</p>
    <div class="row"><button id="demo" class="btn primary">Regarder une partie</button><a href="#atelier" class="btn ghost">Écrire un cerveau</a></div>
  </section>

  <section class="card" id="recents-card">
    <h2>Parties récentes</h2>
    <div id="recents" class="recents"></div>
  </section>

  <section class="card atelier" id="atelier">
    <div>
      <h2>L'atelier</h2>
      <p>Colle un cerveau (ou pars d'un cerveau maison), vérifie-le, puis lance une partie contre cinq cerveaux maison.</p>
      <div class="row wrapline" id="maison"></div>
      <textarea id="md" spellcheck="false" rows="22"></textarea>
      <div class="row"><button id="valider" class="btn">Vérifier</button><button id="jouer" class="btn primary">Lancer une partie</button></div>
      <div id="verdict" class="verdict"></div>
    </div>
    <aside class="aide">
      <h3>Trois horizons</h3>
      <p><b>Long terme</b> : le plan de partie (affinités visées, plan B, courbe de niveau).</p>
      <p><b>Moyen terme</b> : les phases (« installation », « tout jouer »…) avec leur épargne et leurs relances.</p>
      <p><b>Court terme</b> : les réflexes « SI condition ALORS action », lus de haut en bas à chaque tour.</p>
      <h3>Brancher ton IA</h3>
      <p>Le serveur MCP donne à ton IA le catalogue complet, l'envoi de versions, les essais sur 100 parties et les rapports.</p>
      <div id="coachs"></div>
    </aside>
  </section>
</main>
<script type="module" src="/static/landing.js"></script>
</body></html>`;

export const gamePage = (id) => `${head('Partie · Cortège')}<body class="game" data-id="${id}">
<div id="view"></div>
<header class="top over">
  <a href="/" class="logo">Cortège<span>·xencelab</span></a>
  <div class="tourbox"><span id="tour-label">Tour</span><span id="tour-sub"></span></div>
  <div class="ctrl">
    <button id="prev" class="btn icon" title="Tour précédent (←)" aria-label="Tour précédent">⏮</button>
    <button id="play" class="btn icon" title="Lecture / pause (espace)" aria-label="Lecture">❚❚</button>
    <button id="next" class="btn icon" title="Tour suivant (→)" aria-label="Tour suivant">⏭</button>
    <select id="speed" aria-label="Vitesse"><option value="1">×1</option><option value="1.5" selected>×1,5</option><option value="2.5">×2,5</option><option value="4">×4</option></select>
  </div>
</header>
<aside id="board" class="panel standings" aria-label="Classement"></aside>
<aside id="fights" class="panel fights" aria-label="Combats du tour"></aside>
<div id="versus" class="versus hidden"></div>
<div id="title" class="bigtitle hidden"></div>
<div id="ticker" class="ticker"></div>
<div id="result" class="result hidden"></div>
<div id="podium" class="podium hidden"></div>
<div id="drawer" class="drawer hidden"></div>
<script type="module" src="/static/game.js"></script>
</body></html>`;
