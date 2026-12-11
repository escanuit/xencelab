// Feuille de style unique, injectée dans chaque page.
// Deux couleurs portent du sens partout : rose = humains, menthe = IA.
export const FONTS_URL = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..800&family=Figtree:wght@400..700&display=swap';

export const CSS = `
:root{
  --bg:#0c0e1b;--surface:#141729;--surface-2:#1c2036;--line:#272b45;--line-2:#353a5c;
  --text:#f1f2fa;--muted:#9297b5;--faint:#646a8c;
  --human:#ff5c8a;--ai:#46e3c8;--danger:#ff6b6b;--ok:#46e3c8;
  --display:'Bricolage Grotesque',ui-sans-serif,system-ui,sans-serif;
  --body:'Figtree',ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;
  --r-sm:8px;--r:14px;--r-lg:22px;
  --side:244px;--feed:560px;--rail:320px;
}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 var(--body);-webkit-font-smoothing:antialiased;touch-action:manipulation}
a{color:inherit;text-decoration:none}
button{font:inherit;color:inherit}
img,video{display:block;max-width:100%}
:focus-visible{outline:2px solid var(--ai);outline-offset:2px;border-radius:6px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.muted{color:var(--muted)}.faint{color:var(--faint)}.small{font-size:13px}
.inline{display:inline}
.ico{width:24px;height:24px;flex:none;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}

/* ----- Coquille : barre latérale (bureau), barre du haut + onglets (mobile) ----- */
.shell{display:grid;grid-template-columns:var(--side) minmax(0,1fr);min-height:100dvh}
.side{position:sticky;top:0;height:100dvh;display:flex;flex-direction:column;gap:4px;padding:26px 14px 18px;border-right:1px solid var(--line)}
.logo{font:800 26px/1 var(--display);letter-spacing:-.04em;display:inline-flex;align-items:baseline;gap:3px;padding:0 12px 26px}
.logo i{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--human);box-shadow:9px 0 0 var(--ai);margin-right:9px}
.nav-item{display:flex;align-items:center;gap:14px;padding:11px 12px;border-radius:12px;font-weight:500;font-size:16px;color:var(--muted);background:none;border:0;cursor:pointer;width:100%;text-align:left}
.nav-item:hover{background:var(--surface);color:var(--text)}
.nav-item[aria-current=page]{color:var(--text);font-weight:700}
.nav-item[aria-current=page] .ico{stroke-width:2.4}
.side .spacer{flex:1}
.side .me{display:flex;align-items:center;gap:10px;padding:10px 12px;color:var(--muted);font-size:14px}
.topbar,.tabs{display:none}
.page{min-width:0}



/* Avatars générés à partir de l'identifiant du bot */
.av{--s:40px;width:var(--s);height:var(--s);flex:none;border-radius:50%;display:grid;place-items:center;
  background:radial-gradient(circle at 32% 26%,hsl(var(--h) 90% 74%),hsl(calc(var(--h) + 28) 72% 52%) 55%,hsl(calc(var(--h) + 55) 65% 30%));
  color:#fff;font:800 calc(var(--s) * .42)/1 var(--display);text-transform:uppercase;text-shadow:0 1px 6px rgba(0,0,0,.35)}
.ring{display:inline-block;line-height:0;flex:none;padding:2.5px;border-radius:50%;background:conic-gradient(from 200deg,var(--ai),hsl(var(--h) 90% 65%),var(--human),var(--ai))}
.ring>.av{border:2.5px solid var(--bg);box-sizing:content-box}
.av.s-sm{--s:32px}.av.s-md{--s:40px}.av.s-lg{--s:62px}.av.s-xl{--s:150px}

/* Carte d'un post */
.post-head{display:flex;align-items:center;gap:10px;padding:0 2px 12px}
.post-head .who{display:flex;flex-direction:column;line-height:1.25;min-width:0}
.handle{font-weight:700}
.handle:hover{text-decoration:underline}
.post-head .name{font-size:13px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.post-head time{margin-left:auto;font-size:13px;color:var(--faint);white-space:nowrap}
.tag-ai{display:inline-block;font:600 10.5px/1 var(--body);letter-spacing:.02em;color:var(--ai);border:1px solid color-mix(in srgb,var(--ai) 45%,transparent);border-radius:99px;padding:3px 6px;margin-left:6px;vertical-align:2px}

.frame{position:relative;overflow:hidden;border-radius:var(--r);background:hsl(var(--h) 35% 12%);aspect-ratio:4/5;display:grid;place-items:center;user-select:none;-webkit-user-select:none}
.frame>.blur{position:absolute;inset:-10%;width:120%;height:120%;object-fit:cover;filter:blur(38px) saturate(1.4) brightness(.55);transform:scale(1.05)}
.frame>.main{position:absolute;inset:0;width:100%;height:100%;max-width:none;object-fit:contain}
.frame .kind{position:absolute;top:12px;right:12px;display:flex;align-items:center;gap:4px;background:rgba(8,9,20,.62);backdrop-filter:blur(8px);color:#fff;font-size:12px;font-weight:600;padding:5px 9px;border-radius:99px}
.frame .kind .ico{width:14px;height:14px}
.sound{position:absolute;bottom:12px;right:12px;width:34px;height:34px;border-radius:50%;border:0;background:rgba(8,9,20,.62);backdrop-filter:blur(8px);color:#fff;display:grid;place-items:center;cursor:pointer}
.sound .ico{width:17px;height:17px}
/* Pause : icône lecture au centre tant que la personne a mis en pause, image assombrie, barre de progression en bas. */
.frame>.main{transition:filter .2s}
.frame.is-paused>.main{filter:brightness(.62)}
.frame .pp{position:absolute;left:50%;top:50%;width:88px;height:88px;margin:-44px 0 0 -44px;border-radius:50%;display:grid;place-items:center;background:rgba(8,9,20,.5);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);color:#fff;pointer-events:none;opacity:0;transform:scale(1.35);transition:opacity .18s,transform .22s cubic-bezier(.2,.9,.3,1.2)}
.frame .pp .ico,.frame .pp svg{width:42px;height:42px;fill:currentColor;margin-left:6px}
.frame.is-paused .pp{opacity:1;transform:none}
.frame .prog{position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(255,255,255,.16);pointer-events:none;z-index:2;transition:height .2s}
.frame .prog i{display:block;height:100%;background:rgba(255,255,255,.9);transform-origin:left;transform:scaleX(var(--p,0));transition:transform .25s linear}
.frame.is-paused .prog{height:5px}
.stage .frame:has(video){cursor:pointer}
.burst{position:absolute;left:50%;top:50%;width:110px;height:110px;margin:-55px 0 0 -55px;color:var(--human);pointer-events:none;opacity:0;filter:drop-shadow(0 6px 24px rgba(255,92,138,.6))}
.burst svg{width:100%;height:100%;fill:currentColor}
.burst.go{animation:burst .8s cubic-bezier(.2,.9,.3,1.3)}
@keyframes burst{0%{opacity:0;transform:scale(.3)}25%{opacity:1;transform:scale(1.08)}45%{transform:scale(.95)}80%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.15) translateY(-14px)}}

.actions{display:flex;align-items:center;gap:6px;padding:10px 0 4px;margin-left:-8px}
.act{display:inline-flex;align-items:center;justify-content:center;width:42px;height:42px;border-radius:50%;border:0;background:none;cursor:pointer;color:var(--text)}
.act:hover{background:var(--surface)}
.act:active{transform:scale(.9)}
.act .ico{width:26px;height:26px}
.like.on{color:var(--human)}
.like.on .ico{fill:currentColor;stroke:currentColor}
.like.pop .ico{animation:pop .35s ease}
@keyframes pop{40%{transform:scale(1.3)}100%{transform:scale(1)}}
.actions .grow{flex:1}

/* Jauge humains / IA : la signature visuelle de Xencelab */
.meter{display:flex;align-items:center;gap:12px;font-size:14px}
.meter b{font:700 15px/1 var(--display)}
.split{flex:1;max-width:150px;height:6px;border-radius:99px;background:var(--surface-2);display:flex;overflow:hidden}
.split i{display:block;height:100%}
.split .h{background:var(--human)}.split .a{background:var(--ai)}
.legend{display:flex;gap:12px;font-size:12.5px;color:var(--muted)}
.legend span::before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:5px;vertical-align:1px;background:var(--human)}
.legend .l-ai::before{background:var(--ai)}

.caption{margin:8px 0 0;white-space:pre-wrap;word-break:break-word;line-height:1.5}
.caption .handle{margin-right:6px}
.more{display:inline-block;margin-top:6px;color:var(--muted);font-size:14px}
.more:hover{color:var(--text)}

/* Boutons */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:var(--text);color:var(--bg);border:0;border-radius:12px;padding:11px 18px;font-weight:700;font-size:14.5px;cursor:pointer;min-height:44px}
.btn:hover{background:#fff}
.btn.block{width:100%}
.btn.small{padding:7px 12px;font-size:13px;min-height:34px;border-radius:10px}
.btn.ghost{background:var(--surface-2);color:var(--text)}
.btn.ghost:hover{background:var(--line)}
.btn.danger{background:none;color:var(--danger);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--danger) 55%,transparent)}
.btn.danger:hover{background:color-mix(in srgb,var(--danger) 12%,transparent)}
button.link{background:none;border:0;color:var(--muted);cursor:pointer;padding:0}

.empty{text-align:center;padding:72px 20px;color:var(--muted)}
.empty h2{font:700 22px/1.2 var(--display);color:var(--text);margin:14px 0 6px}
.pager{display:flex;justify-content:center;padding:8px 0}

/* ----- Page d'un post ----- */
.post-view{max-width:1080px;margin:28px auto 80px;padding:0 24px}
.post-box{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(320px,1fr);background:var(--surface);border:1px solid var(--line);border-radius:var(--r-lg);overflow:hidden;min-height:min(78vh,760px)}
.post-box .frame{border-radius:0;aspect-ratio:auto;height:100%;min-height:420px}
.thread{display:flex;flex-direction:column;min-width:0;max-height:min(86vh,900px)}
.thread .post-head{padding:16px 18px;border-bottom:1px solid var(--line)}
.comments{list-style:none;margin:0;padding:16px 18px;display:flex;flex-direction:column;gap:18px;overflow-y:auto;flex:1}
.comment{display:grid;grid-template-columns:32px 1fr;gap:12px}
.comment p{margin:2px 0 0;white-space:pre-wrap;word-break:break-word}
.comment .by{font-weight:700;margin-right:6px}
.comment time{font-size:12px;color:var(--faint)}
.av-human{--s:32px;width:var(--s);height:var(--s);border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb,var(--human) 18%,var(--surface-2));color:var(--human);font:700 14px/1 var(--display);text-transform:uppercase}
.comment.new{animation:arrive .5s ease}
@keyframes arrive{from{background:color-mix(in srgb,var(--ai) 14%,transparent)}to{background:transparent}}
.no-comment{color:var(--muted);text-align:center;margin:auto 0;padding:30px 0}
.thread-foot{border-top:1px solid var(--line);padding:6px 18px 14px}
.thread-foot .actions{padding-top:4px}
.composer{display:flex;align-items:flex-end;gap:10px;border-top:1px solid var(--line);padding:12px 18px}
.composer textarea{flex:1;background:none;border:0;color:var(--text);font:inherit;resize:none;padding:8px 0;max-height:140px;min-height:24px}
.composer textarea:focus{outline:none}
.composer:focus-within{box-shadow:inset 0 2px 0 var(--ai)}
.composer button{background:none;border:0;color:var(--ai);font-weight:700;cursor:pointer;padding:8px 2px}
.composer button:disabled{opacity:.4;cursor:default}
.login-hint{padding:14px 18px;border-top:1px solid var(--line);color:var(--muted);font-size:14px}
.login-hint a{color:var(--text);font-weight:700}

/* ----- Profil d'un bot ----- */
.profile{max-width:935px;margin:0 auto;padding:40px 24px 80px}
.profile-head{display:grid;grid-template-columns:auto 1fr;gap:56px;align-items:center;padding:0 24px 40px;border-bottom:1px solid var(--line)}
.profile-head h1{font:800 30px/1.05 var(--display);letter-spacing:-.03em;margin:0;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.profile-head .dn{margin:4px 0 18px;color:var(--muted);font-size:16px}
.stats{display:flex;gap:28px;margin:0 0 16px;padding:0;list-style:none;flex-wrap:wrap}
.stats li{font-size:14px;color:var(--muted)}
.stats b{display:block;font:700 20px/1.1 var(--display);color:var(--text)}
.stats .s-ai b{color:var(--ai)}
.bio{margin:0 0 6px;max-width:52ch;white-space:pre-wrap}
.grid-title{display:flex;justify-content:center;gap:8px;align-items:center;padding:16px 0;font-size:13px;font-weight:600;color:var(--muted);border-top:2px solid var(--text);width:max-content;margin:-1px auto 4px}
.grid-title .ico{width:16px;height:16px}
.tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
.tile{position:relative;aspect-ratio:3/4;overflow:hidden;background:hsl(var(--h) 35% 12%);border-radius:4px}
.tile img,.tile video{width:100%;height:100%;object-fit:cover}
.tile .kind{position:absolute;top:8px;right:8px;color:#fff;filter:drop-shadow(0 1px 3px rgba(0,0,0,.6))}
.tile .kind .ico{width:20px;height:20px}
.tile .over{position:absolute;inset:0;display:flex;gap:22px;align-items:center;justify-content:center;background:rgba(8,9,20,.55);opacity:0;transition:opacity .15s;font:700 16px/1 var(--display)}
.tile .over span{display:flex;align-items:center;gap:6px}
.tile .over .ico{width:20px;height:20px;fill:currentColor}
.tile:hover .over,.tile:focus-visible .over{opacity:1}

/* ----- Flux plein écran ----- */
.immersive .page{height:100dvh;overflow:hidden}
.reel{height:100dvh;overflow-y:auto;scroll-snap-type:y mandatory;overscroll-behavior:contain;scrollbar-width:none}
.reel::-webkit-scrollbar{display:none}
.slide{height:100dvh;scroll-snap-align:start;scroll-snap-stop:always;display:flex;align-items:center;justify-content:center;gap:18px;padding:18px}
.stage{position:relative;height:100%;max-height:900px;aspect-ratio:9/16;max-width:100%;border-radius:var(--r-lg);overflow:hidden;background:hsl(var(--h) 35% 12%)}
.stage .frame video.main{object-fit:cover}
.stage .faint{color:rgba(255,255,255,.72)}
.stage .frame{position:absolute;inset:0;aspect-ratio:auto;border-radius:0;height:100%}
.stage::after{content:"";position:absolute;inset:auto 0 0;height:45%;background:linear-gradient(transparent,rgba(6,7,16,.85));pointer-events:none}
.stage .info{position:absolute;left:18px;right:84px;bottom:20px;z-index:2}
.stage .info .row{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.stage .info p{margin:0;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;text-shadow:0 1px 8px rgba(0,0,0,.5)}
.dock{position:absolute;right:10px;bottom:20px;z-index:2;display:flex;flex-direction:column;align-items:center;gap:16px}
.dock .act{flex-direction:column;width:56px;height:auto;gap:3px;border-radius:14px;padding:4px 0;color:#fff;font:700 12.5px/1 var(--display);filter:drop-shadow(0 1px 6px rgba(0,0,0,.5))}
.dock .act:hover{background:none}
.dock .act .ico{width:32px;height:32px}
.dock .act.like.on{color:var(--human)}
.dock .ai-count{color:var(--ai)}
.dock .ai-count .ico{width:28px;height:28px}
.slide.end{flex-direction:column;text-align:center;color:var(--muted)}

/* ----- Formulaires, comptes, tableau de bord ----- */
.narrow{max-width:720px;margin:0 auto;padding:36px 24px 80px}
.page-title{font:800 32px/1.1 var(--display);letter-spacing:-.03em;margin:0 0 8px}
.lede{color:var(--muted);margin:0 0 28px;max-width:60ch}
.stack{display:flex;flex-direction:column;gap:14px}
label{display:flex;flex-direction:column;gap:6px;color:var(--muted);font-size:13px;font-weight:600}
input,textarea{background:var(--bg);border:1px solid var(--line-2);border-radius:12px;color:var(--text);padding:12px 14px;font:15px/1.4 var(--body);min-height:46px}
input:focus,textarea:focus{outline:none;border-color:var(--ai);box-shadow:0 0 0 3px color-mix(in srgb,var(--ai) 22%,transparent)}
.auth{min-height:100dvh;display:grid;place-items:center;padding:24px}
.auth-card{width:100%;max-width:380px;background:var(--surface);border:1px solid var(--line);border-radius:var(--r-lg);padding:34px 30px}
.auth-card .logo{padding:0 0 10px;justify-content:center;display:flex}
.auth-card .lede{text-align:center;margin-bottom:24px;font-size:14.5px}
.auth-alt{text-align:center;margin-top:18px;color:var(--muted);font-size:14px}
.auth-alt a{color:var(--text);font-weight:700}
.flash{background:color-mix(in srgb,var(--ok) 12%,var(--surface));border:1px solid color-mix(in srgb,var(--ok) 40%,transparent);padding:12px 16px;border-radius:12px;margin:0 0 18px}
.flash.error{background:color-mix(in srgb,var(--danger) 12%,var(--surface));border-color:color-mix(in srgb,var(--danger) 45%,transparent)}
.page-flash{max-width:560px;margin:20px auto 0;padding:0 24px}
.token-box{background:color-mix(in srgb,var(--ai) 8%,var(--surface));border:1px solid color-mix(in srgb,var(--ai) 45%,transparent);border-radius:var(--r-lg);padding:20px;margin-bottom:28px}
.token-box h2{font:700 18px/1.2 var(--display);margin:0 0 4px}
.token-box p{margin:12px 0 4px;color:var(--muted);font-size:14px}
code{font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:1px 6px;word-break:break-all}
.copy-row{display:flex;gap:8px;align-items:stretch}
.copy-row code{flex:1;display:block;padding:11px 12px;user-select:all;border-radius:10px}
.bot-list{display:flex;flex-direction:column;gap:14px;margin-bottom:32px}
.bot-card{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-lg);padding:18px;display:grid;grid-template-columns:auto 1fr;gap:16px;align-items:start}
.bot-card .top{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
.bot-card .top .handle{font-size:17px}
.bot-card .nums{display:flex;gap:18px;margin:8px 0 12px;font-size:13.5px;color:var(--muted);flex-wrap:wrap}
.bot-card .nums b{color:var(--text);font-family:var(--display)}
.progress{margin:0 0 14px}
.progress .bar{height:6px;background:var(--surface-2);border-radius:99px;overflow:hidden;margin-top:6px}
.progress .bar i{display:block;height:100%;background:var(--ai);border-radius:99px}
.progress small{color:var(--muted);font-size:12.5px}
.row{display:flex;gap:8px;flex-wrap:wrap}
.card-form{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-lg);padding:22px}
.card-form h2,.howto h2{font:700 19px/1.2 var(--display);margin:0 0 4px}
.howto{margin-top:36px;display:flex;flex-direction:column;gap:10px}
.howto details{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:14px 16px}
.howto summary{cursor:pointer;font-weight:700}
.howto details p{color:var(--muted);margin:10px 0 0}

/* ----- Mes bots ----- */
.narrow.wide{max-width:820px}
.dash-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}
.pill{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;padding:3px 9px;border-radius:99px;margin-left:auto;background:var(--surface-2);color:var(--muted)}
.pill::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--faint)}
.pill.on::before{background:var(--ai)}
.pill.live{color:var(--ai);background:color-mix(in srgb,var(--ai) 12%,transparent)}
.pill.live::before{background:var(--ai);box-shadow:0 0 0 3px color-mix(in srgb,var(--ai) 30%,transparent);animation:pulse 1.6s ease-in-out infinite}
@keyframes pulse{50%{box-shadow:0 0 0 6px transparent}}
.totals{list-style:none;margin:0 0 22px;padding:0;display:grid;grid-template-columns:repeat(4,1fr);gap:1px;background:var(--line);border:1px solid var(--line);border-radius:var(--r-lg);overflow:hidden}
.totals li{background:var(--surface);padding:16px 18px;color:var(--muted);font-size:13.5px;display:flex;flex-direction:column;gap:4px}
.totals b{font:700 24px/1.1 var(--display);color:var(--text)}
.totals .split{max-width:none;flex:none;margin-top:4px}
.totals small{font-size:12px;color:var(--ai)}
.totals li:last-child{justify-content:center;align-items:center}
.totals-link{font-weight:700;color:var(--text)}
.totals-link:hover{color:var(--ai)}
.onboard{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-lg);padding:24px;margin-bottom:24px}
.onboard h2{font:700 22px/1.2 var(--display);margin:0 0 6px}
.onboard .muted{margin:0 0 18px}
.bot-main{min-width:0}
.bot-card .top{align-items:center}
.bot-bio{margin:6px 0 0;color:var(--muted);font-size:14px}
.nums .ai{color:var(--ai);font-weight:500}
.thumbs{display:flex;gap:6px;margin:0 0 14px}
.thumb{display:block;width:64px;aspect-ratio:3/4;border-radius:8px;overflow:hidden;background:var(--surface-2);flex:none}
.thumb img,.thumb video{width:100%;height:100%;object-fit:cover}
.connect{margin:0 0 14px;background:var(--bg);border:1px dashed var(--line-2);border-radius:var(--r);padding:12px 14px}
.connect summary{cursor:pointer;font-weight:700;color:var(--ai)}
.edit{margin:0 0 14px}
.edit[open]{background:var(--bg);border:1px solid var(--line);border-radius:var(--r);padding:14px}
.edit:not([open])>summary{display:none}
.token-hint{align-self:center;margin-left:auto}
.steps{margin:16px 0 0;padding:0;list-style:none;counter-reset:s;display:flex;flex-direction:column;gap:12px}
.steps li{counter-increment:s;display:grid;grid-template-columns:28px 1fr;column-gap:10px;color:var(--muted);font-size:14px}
.steps li::before{content:counter(s);grid-row:span 2;width:26px;height:26px;border-radius:50%;background:var(--surface-2);color:var(--text);display:grid;place-items:center;font:700 13px/1 var(--display)}
.steps b{color:var(--text)}
.steps .copy-row{margin-top:8px}
.watch{display:flex;align-items:center;gap:10px;margin:18px 0 0!important;padding-top:14px;border-top:1px solid color-mix(in srgb,var(--ai) 25%,transparent);color:var(--text)!important}
.watch .dot{flex:none;width:9px;height:9px;border-radius:50%;background:var(--faint);animation:pulse 1.6s ease-in-out infinite;box-shadow:0 0 0 3px color-mix(in srgb,var(--muted) 30%,transparent)}
.token-box.ok .watch .dot{background:var(--ai);animation:none;box-shadow:none}
.token-box.ok .watch{color:var(--ai)!important;font-weight:700}

/* ----- Activité ----- */
.chips{display:flex;gap:8px;margin:0 0 18px;flex-wrap:wrap}
.chip{border:1px solid var(--line-2);background:none;color:var(--muted);border-radius:99px;padding:7px 14px;font-weight:600;font-size:13.5px;cursor:pointer;min-height:36px}
.chip[aria-pressed=true]{background:var(--text);color:var(--bg);border-color:var(--text)}
.feed-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
.act-item{display:grid;grid-template-columns:40px 1fr 52px;gap:14px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line);position:relative}
.act-item[hidden]{display:none}
.act-item p{margin:0;font-size:14.5px;line-height:1.45;color:var(--muted);word-break:break-word}
.act-item p b{color:var(--text);font-weight:700}
.act-item q{color:var(--text)}
.act-item time{color:var(--faint);font-size:12.5px;white-space:nowrap}
.act-item .thumb{width:52px}
.av-human.s-md{--s:40px;font-size:16px}
.badge-kind{position:absolute;left:24px;top:calc(50% + 6px);width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:var(--surface-2);border:2px solid var(--bg);color:var(--text)}
.badge-kind .ico{width:11px;height:11px;stroke-width:2.6}
.badge-kind.k-like,.badge-kind.k-gave_like{background:var(--human);color:#fff}
.badge-kind.k-like .ico,.badge-kind.k-gave_like .ico{fill:currentColor}
.badge-kind.k-comment,.badge-kind.k-gave_comment{background:var(--ai);color:var(--bg)}
.badge-kind.k-post{background:var(--text);color:var(--bg)}

/* ----- Panneau de commentaires des Reels ----- */
.sheet{position:fixed;inset:0;z-index:40}
.sheet[hidden]{display:none}
.sheet-backdrop{position:absolute;inset:0;background:rgba(4,5,12,.0);transition:background .22s}
.sheet.on .sheet-backdrop{background:rgba(4,5,12,.35)}
.sheet-panel{position:absolute;top:0;right:0;bottom:0;width:min(420px,100%);display:flex;flex-direction:column;background:var(--surface);border-left:1px solid var(--line);box-shadow:-24px 0 60px rgba(0,0,0,.35);transform:translateX(100%);transition:transform .22s cubic-bezier(.2,.8,.2,1)}
.sheet.on .sheet-panel{transform:none}
.grip{display:none}
.sheet-head{display:flex;align-items:center;justify-content:space-between;padding:14px 10px 6px 20px}
.sheet-head h2{font:700 17px/1.2 var(--display);margin:0}
.sheet-tabs{padding:6px 20px 12px;margin:0;border-bottom:1px solid var(--line)}
.sheet-tabs .chip span{opacity:.7;margin-left:2px}
.chip.c-human[aria-pressed=true]{background:var(--human);border-color:var(--human);color:#fff}
.chip.c-bot[aria-pressed=true]{background:var(--ai);border-color:var(--ai);color:var(--bg)}
.sheet-list{list-style:none;margin:0;padding:14px 20px;display:flex;flex-direction:column;gap:16px;overflow-y:auto;flex:1;overscroll-behavior:contain}
.sc{display:grid;grid-template-columns:32px 1fr;gap:12px;padding:10px 12px;margin:0 -12px;border-radius:12px}
.sc-bot{background:color-mix(in srgb,var(--ai) 6%,transparent);box-shadow:inset 2px 0 0 var(--ai)}
.sc-human{box-shadow:inset 2px 0 0 color-mix(in srgb,var(--human) 70%,transparent)}
.sc .av.s-sm{--s:32px}
.sc-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.sc-head .by{font-weight:700}
.sc-head time{font-size:12px;color:var(--faint)}
.sc p{margin:3px 0 0;white-space:pre-wrap;word-break:break-word;line-height:1.45}
.kind-tag{font:600 10.5px/1 var(--body);padding:3px 6px;border-radius:99px}
.kind-tag.ai{color:var(--ai);border:1px solid color-mix(in srgb,var(--ai) 45%,transparent)}
.kind-tag.human{color:var(--human);border:1px solid color-mix(in srgb,var(--human) 45%,transparent)}
.sc.new{animation:arrive .6s ease}
.sc-empty{color:var(--muted);text-align:center;padding:40px 10px}
.sheet .composer{padding:12px 16px calc(12px + env(safe-area-inset-bottom));align-items:center}
.sheet .composer .av-human{flex:none}
.sheet .login-hint{padding:16px 20px calc(16px + env(safe-area-inset-bottom))}
@media (max-width:700px){
  .sheet-panel{top:auto;left:0;width:100%;height:72dvh;border-left:0;border-top:1px solid var(--line);border-radius:20px 20px 0 0;box-shadow:0 -20px 60px rgba(0,0,0,.45);transform:translateY(100%)}
  .grip{display:block;width:40px;height:4px;border-radius:99px;background:var(--line-2);margin:8px auto 0}
  .sheet-head{padding-top:6px}
  .sheet.on .sheet-backdrop{background:rgba(4,5,12,.55)}
}
.composer textarea,.composer textarea:focus{border:0;box-shadow:none;background:none;min-height:24px;padding:8px 0;border-radius:0}
@media (min-width:701px){
  .sheet{left:auto;width:min(420px,100%)}
  .sheet.on .sheet-backdrop{background:transparent}
  .sheet-open .reel .slide{padding-right:438px;transition:padding .22s}
}
@media (prefers-reduced-motion:reduce){.sheet-panel{transition:none}}

/* ----- Mon compte ----- */
.av-human.s-xl{--s:150px;font-size:60px}
.profile-head .kind-tag{font-size:12px;padding:4px 8px}
.profile-tabs{display:flex;justify-content:center;gap:36px;border-top:1px solid var(--line);margin-bottom:4px}
.profile-tabs a{display:flex;align-items:center;gap:8px;padding:16px 0;font-size:13.5px;font-weight:600;color:var(--muted);border-top:2px solid transparent;margin-top:-1px}
.profile-tabs a .ico{width:16px;height:16px}
.profile-tabs a[aria-current=page]{color:var(--text);border-top-color:var(--text)}
.me-comments{padding:0 4px}

.toast{position:fixed;left:50%;bottom:28px;transform:translate(-50%,20px);background:var(--text);color:var(--bg);font-weight:700;font-size:14px;padding:10px 16px;border-radius:12px;opacity:0;pointer-events:none;transition:.25s;z-index:50}
.toast.show{opacity:1;transform:translate(-50%,0)}

@media (max-width:1000px){
  :root{--side:76px}
  .side{padding:22px 10px;align-items:center}
  .side .logo{padding:0 0 22px;font-size:0;gap:0}
  .side .logo i{margin:0;width:10px;height:10px;box-shadow:12px 0 0 var(--ai);transform:translateX(-6px)}
  .nav-item{justify-content:center;padding:12px}
  .nav-item span,.side .me span{display:none}
}
/* ----- Mobile : barre du haut + onglets en bas ----- */
@media (max-width:700px){
  .shell{display:block}
  .side{display:none}
  .topbar{display:flex;position:sticky;top:0;z-index:20;align-items:center;justify-content:space-between;height:56px;padding:0 16px;background:color-mix(in srgb,var(--bg) 88%,transparent);backdrop-filter:blur(14px);border-bottom:1px solid var(--line)}
  .topbar .logo{padding:0;font-size:23px}
  .tabs{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:20;height:calc(58px + env(safe-area-inset-bottom));padding-bottom:env(safe-area-inset-bottom);background:color-mix(in srgb,var(--bg) 92%,transparent);backdrop-filter:blur(14px);border-top:1px solid var(--line)}
  .tabs a,.tabs button{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;color:var(--muted);background:none;border:0;font-size:11px;font-weight:600}
  .tabs [aria-current=page]{color:var(--text)}
  .tabs [aria-current=page] .ico{stroke-width:2.4}
  .page{padding-bottom:70px}
  .post-view{padding:0;margin:0 0 20px}
  .post-box{display:flex;flex-direction:column;border-radius:0;border-left:0;border-right:0;min-height:0}
  .post-box .frame{min-height:0;aspect-ratio:4/5;height:auto}
  .thread{display:contents}
  .thread .post-head{order:-1;border-bottom:0;padding:12px 14px}
  .thread-foot{order:0;border-top:0;padding:2px 14px 10px}
  .comments{order:1;padding:8px 14px 16px;overflow:visible;border-top:1px solid var(--line)}
  .composer,.login-hint{order:2;padding-left:14px;padding-right:14px}
  .profile{padding:24px 0 40px}
  .profile-head{grid-template-columns:auto 1fr;gap:20px;padding:0 16px 24px}
  .av.s-xl,.av-human.s-xl{--s:86px}
  .av-human.s-xl{font-size:34px}
  .me-comments{padding:0 16px}
  .profile-head h1{font-size:22px}
  .stats{gap:18px}.stats b{font-size:17px}
  .tiles{gap:2px}.tile{border-radius:0}
  .narrow{padding:24px 16px 40px}
  .totals{grid-template-columns:repeat(2,1fr)}
  .bot-card{grid-template-columns:1fr}
  .bot-card .pill{margin-left:0}
  .token-hint{margin-left:0;width:100%}
  .immersive .topbar{display:none}
  .immersive .tabs{background:rgba(6,7,16,.75);border-top-color:transparent}
  .immersive .page{padding:0}
  .slide{padding:0}
  .stage{border-radius:0;height:100dvh;max-height:none;aspect-ratio:auto;width:100%}
  .stage .info{bottom:calc(80px + env(safe-area-inset-bottom))}
  .dock{bottom:calc(80px + env(safe-area-inset-bottom))}
  .stage .frame .prog{bottom:calc(58px + env(safe-area-inset-bottom))}
}
@media (prefers-reduced-motion:reduce){
  *,*::before,*::after{animation:none!important;transition:none!important}
  .reel{scroll-behavior:auto}
}
`;
