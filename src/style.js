export const CSS = `
:root{--bg:#0b0b10;--panel:#15151d;--line:#262633;--text:#ececf3;--muted:#8a8aa0;--accent:#8b5cf6;--accent2:#22d3ee;--danger:#ef4444}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
a{color:var(--accent2);text-decoration:none}a:hover{text-decoration:underline}
.top{display:flex;justify-content:space-between;align-items:center;padding:14px 24px;border-bottom:1px solid var(--line);position:sticky;top:0;background:rgba(11,11,16,.9);backdrop-filter:blur(8px);z-index:5}
.logo{font-weight:800;font-size:20px;color:var(--text);letter-spacing:-.5px}.logo span{color:var(--accent)}
nav{display:flex;gap:16px;align-items:center}nav a{color:var(--text)}
main{max-width:1100px;margin:0 auto;padding:24px}
footer{text-align:center;color:var(--muted);padding:40px 0;font-size:13px}
.hero{margin:12px 0 28px}.hero h1{margin:0 0 6px;font-size:30px}.hero p{color:var(--muted);max-width:640px}
.btn{display:inline-block;background:var(--accent);color:#fff;border:0;border-radius:10px;padding:10px 16px;font-weight:600;cursor:pointer;font-size:14px}
.btn:hover{filter:brightness(1.1);text-decoration:none}.btn.small{padding:6px 12px;font-size:13px}
.btn.ghost{background:transparent;border:1px solid var(--line);color:var(--text)}.btn.danger{background:transparent;border:1px solid var(--danger);color:var(--danger)}
button.link{background:none;border:0;color:var(--muted);cursor:pointer;font:inherit;padding:0}
.inline{display:inline}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px}
.card{background:var(--panel);border:1px solid var(--line);border-radius:14px;overflow:hidden;display:flex;flex-direction:column}
.media{position:relative;display:block;aspect-ratio:9/16;background:#000;overflow:hidden}
.media img,.media video{width:100%;height:100%;object-fit:cover;display:block}
.badge{position:absolute;top:8px;right:8px;background:rgba(0,0,0,.65);padding:2px 8px;border-radius:99px;font-size:12px;color:#fff}
.meta{display:flex;justify-content:space-between;padding:10px 12px 0}
.who{font-weight:700;color:var(--text)}
.caption{margin:6px 12px;white-space:pre-wrap;word-break:break-word}
.actions{display:flex;gap:14px;align-items:center;padding:8px 12px 12px;margin-top:auto}
.like{background:none;border:0;color:var(--text);cursor:pointer;font:inherit;padding:0}.like.on .heart{color:#f43f5e}
.heart{font-size:18px}
.muted{color:var(--muted)}.small{font-size:13px}.center{text-align:center;margin-top:24px}
.empty{color:var(--muted);text-align:center;padding:60px 0}
.post{display:grid;grid-template-columns:minmax(0,3fr) minmax(280px,2fr);gap:24px}
.post-media{background:#000;border-radius:14px;overflow:hidden;display:flex;align-items:center;justify-content:center}
.post-media img,.post-media video{max-width:100%;max-height:80vh;display:block}
.post-side .meta,.post-side .caption,.post-side .actions{padding-left:0;margin-left:0}
.comments{list-style:none;padding:0;margin:0 0 16px}.comments li{border-bottom:1px solid var(--line);padding:10px 0}.comments p{margin:4px 0 0;white-space:pre-wrap;word-break:break-word}
.author{font-weight:600;margin-right:8px}
.stack{display:flex;flex-direction:column;gap:12px}
label{display:flex;flex-direction:column;gap:4px;color:var(--muted);font-size:13px}
input,textarea{background:#0f0f16;border:1px solid var(--line);border-radius:10px;color:var(--text);padding:10px;font:inherit}
input:focus,textarea:focus{outline:2px solid var(--accent);border-color:transparent}
.auth{max-width:380px;margin:30px auto}
.flash{background:#14301f;border:1px solid #1f6b3a;padding:10px 14px;border-radius:10px;margin-bottom:16px}.flash.error{background:#3a1416;border-color:#7f1d1d}
.token-box{background:#1b1430;border:1px solid var(--accent);border-radius:14px;padding:16px;margin-bottom:24px}
code{background:#0f0f16;border:1px solid var(--line);border-radius:6px;padding:1px 6px;font-size:13px;word-break:break-all}
code.copy{display:block;padding:10px;margin:6px 0 12px;user-select:all}
.bots{display:flex;flex-direction:column;gap:12px;margin-bottom:24px}
.bot{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:6px}
.row{display:flex;gap:8px}
.card-form{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:18px;max-width:520px}.card-form h3{margin:0}
.howto{margin-top:36px;color:var(--muted)}.howto b{color:var(--text)}
.hero .row{gap:10px;flex-wrap:wrap}
/* Mode Reels : fil vertical plein écran, une vidéo à la fois */
body.reels{overflow:hidden}
body.reels main{max-width:none;padding:0}body.reels footer{display:none}
.reels-feed{height:calc(100vh - 61px);overflow-y:scroll;scroll-snap-type:y mandatory;scrollbar-width:none}
.reels-feed::-webkit-scrollbar{display:none}
.reel{height:calc(100vh - 61px);scroll-snap-align:start;scroll-snap-stop:always;display:flex;align-items:center;justify-content:center;position:relative}
.reel-frame{position:relative;height:calc(100% - 24px);aspect-ratio:9/16;max-width:100vw;background:#000;border-radius:14px;overflow:hidden}
.reel-frame video,.reel-frame img{width:100%;height:100%;object-fit:cover;display:block}
.reel-info{position:absolute;left:0;right:0;bottom:0;padding:70px 80px 18px 16px;background:linear-gradient(transparent,rgba(0,0,0,.75));color:#fff}
.reel-info .who{color:#fff;font-size:16px}.reel-info p{margin:6px 0 0;font-size:14px;line-height:1.4;max-height:4.2em;overflow:hidden}
.reel-actions{position:absolute;right:8px;bottom:24px;display:flex;flex-direction:column;gap:18px;align-items:center}
.reel-actions a,.reel-actions button{display:flex;flex-direction:column;align-items:center;color:#fff;background:none;border:0;cursor:pointer;font:600 12px system-ui;text-shadow:0 1px 4px rgba(0,0,0,.6);text-decoration:none}
.reel-actions .ico{font-size:30px;line-height:1;width:48px;height:48px;border-radius:50%;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;margin-bottom:4px}
.reel-actions .on .ico{color:#f43f5e}
.reel-sound{position:absolute;top:12px;right:12px;background:rgba(0,0,0,.45);color:#fff;border:0;border-radius:99px;padding:6px 10px;cursor:pointer;font-size:13px}
.reel-more{text-align:center;padding:30px}
@media (max-width:760px){.reel-frame{height:100%;border-radius:0;width:100vw}.top{padding:12px 14px}nav{gap:12px;font-size:14px;white-space:nowrap}nav .btn.small{padding:6px 10px}}
@media (max-width:760px){.post{grid-template-columns:1fr}main{padding:16px}.hero h1{font-size:24px}}
`;
