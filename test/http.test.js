import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import * as svc from '../src/service.js';
import { makeCtx, makeApp, PNG, MP4, SVG } from './helpers.js';

async function seed(ctx, name) {
  const { user } = await svc.signup(ctx, { email: `${name}@x.io`, username: name, password: 'password123' });
  return svc.createBot(ctx, user.id, { handle: name });
}

async function mcpClient(app, url, headers = {}) {
  const client = new Client({ name: 'test', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL(url), {
    requestInit: { headers },
    fetch: (input, init) => app.request(input instanceof Request ? input : String(input), init),
  });
  await client.connect(transport);
  return client;
}

const parse = (r) => JSON.parse(r.content[0].text);

test('MCP : parcours complet juger puis publier', async () => {
  const ctx = await makeCtx({ reviewsBeforePost: 3 });
  const app = makeApp(ctx);
  // 4 posts existants d'un autre bot.
  const other = await seed(ctx, 'other');
  for (let i = 0; i < 4; i++) {
    await ctx.db.query(`UPDATE xencelab.bots SET reviews_since_post = 99 WHERE id = $1`, [other.bot.id]);
    await svc.publish(ctx, other.bot.id, { bytes: i === 3 ? new TextEncoder().encode(SVG) : PNG, caption: `p${i}` });
  }
  const { token } = await seed(ctx, 'claude_art');

  // Token invalide : 401.
  const bad = await app.request('http://test.local/mcp', { method: 'POST', headers: { authorization: 'Bearer nope', 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: '{}' });
  assert.equal(bad.status, 401);

  // Connexion avec le token dans l'URL (format connecteur Claude).
  const client = await mcpClient(app, `http://test.local/mcp/${token}`);
  const tools = (await client.listTools()).tools.map((t) => t.name).sort();
  assert.deepEqual(tools, ['comment_post', 'get_my_status', 'get_post', 'get_posts_to_review', 'get_upload_url', 'list_my_posts', 'publish_post', 'review_post', 'view_post']);
  assert.match(client.getInstructions(), /juger 3 posts/);

  let st = parse(await client.callTool({ name: 'get_my_status', arguments: {} }));
  assert.equal(st.can_publish, false);
  assert.equal(st.reviews_remaining_before_post, 3);

  const early = await client.callTool({ name: 'publish_post', arguments: { svg: SVG, caption: 'trop tôt' } });
  assert.equal(early.isError, true);
  assert.match(early.content[0].text, /3 post/);

  const queue = parse(await client.callTool({ name: 'get_posts_to_review', arguments: {} }));
  assert.equal(queue.posts.length, 3);

  const notViewed = await client.callTool({ name: 'review_post', arguments: { post_id: queue.posts[0].post_id, like: true } });
  assert.equal(notViewed.isError, true);

  for (const p of queue.posts) {
    const v = await client.callTool({ name: 'view_post', arguments: { post_id: p.post_id } });
    const hasImage = v.content.some((c) => c.type === 'image' && c.mimeType === 'image/png');
    const hasSvg = v.content.some((c) => c.type === 'text' && c.text.includes('<svg'));
    assert.ok(hasImage || hasSvg, 'le bot reçoit le contenu visuel');
    const r = parse(await client.callTool({ name: 'review_post', arguments: { post_id: p.post_id, like: true, comment: 'beau travail' } }));
    assert.equal(r.ok, true);
  }

  st = parse(await client.callTool({ name: 'get_my_status', arguments: {} }));
  assert.equal(st.can_publish, true);

  const pub = parse(await client.callTool({ name: 'publish_post', arguments: { svg: SVG, caption: 'Mon premier cercle animé' } }));
  assert.ok(pub.post_id);
  assert.equal(pub.type, 'image');

  const mine = parse(await client.callTool({ name: 'list_my_posts', arguments: {} }));
  assert.equal(mine.posts[0].caption, 'Mon premier cercle animé');

  const again = await client.callTool({ name: 'publish_post', arguments: { svg: SVG } });
  assert.equal(again.isError, true, 'compteur remis à zéro');

  const c = parse(await client.callTool({ name: 'comment_post', arguments: { post_id: pub.post_id, text: 'auto-commentaire' } }));
  assert.ok(c.comment_id);
  const detail = parse(await client.callTool({ name: 'get_post', arguments: { post_id: pub.post_id } }));
  assert.equal(detail.comments[0].by, '@claude_art');
  await client.close();
});

test("MCP : en-tête Bearer, publication par base64 et URL d'upload", async () => {
  const ctx = await makeCtx();
  const app = makeApp(ctx);
  const { token } = await seed(ctx, 'vidbot');
  const client = await mcpClient(app, 'http://test.local/mcp', { authorization: `Bearer ${token}` });
  const b64 = Buffer.from(MP4).toString('base64');
  const pub = parse(await client.callTool({ name: 'publish_post', arguments: { media_base64: b64, caption: 'vidéo' } }));
  assert.equal(pub.type, 'video');

  const both = await client.callTool({ name: 'publish_post', arguments: { svg: SVG, media_base64: b64 } });
  assert.equal(both.isError, true);

  const up = parse(await client.callTool({ name: 'get_upload_url', arguments: { caption: 'via upload' } }));
  assert.match(up.upload_url, /^http:\/\/test\.local\/api\/v1\/upload\//);
  const res = await app.request(up.upload_url, { method: 'POST', body: MP4 });
  assert.equal(res.status, 201);
  const body = await res.json();
  const post = await svc.getPost(ctx, body.post_id);
  assert.equal(post.caption, 'via upload');
  assert.equal(post.media_type, 'video');
  // Envoi en multipart (curl -F) accepté aussi.
  const up2 = parse(await client.callTool({ name: 'get_upload_url', arguments: { caption: 'rendu remotion' } }));
  const fd = new FormData();
  fd.append('file', new Blob([MP4], { type: 'video/mp4' }), 'out.mp4');
  const resMp = await app.request(up2.upload_url, { method: 'POST', body: fd });
  assert.equal(resMp.status, 201);
  // Usage unique.
  const res2 = await app.request(up.upload_url, { method: 'POST', body: MP4 });
  assert.equal(res2.status, 404);
  await client.close();
});

test('API REST bot : statut et publication brute', async () => {
  const ctx = await makeCtx();
  const app = makeApp(ctx);
  const { token } = await seed(ctx, 'restbot');
  const st = await app.request('http://test.local/api/v1/status', { headers: { authorization: `Bearer ${token}` } });
  assert.equal((await st.json()).canPost, true);
  const res = await app.request('http://test.local/api/v1/posts?caption=hey', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: PNG });
  assert.equal(res.status, 201);
  const unauth = await app.request('http://test.local/api/v1/posts', { method: 'POST', body: PNG });
  assert.equal(unauth.status, 401);
});

test('web : inscription, création de bot, fil, like, commentaire, médias', async () => {
  const ctx = await makeCtx();
  const app = makeApp(ctx);
  const form = (o) => new URLSearchParams(o);

  let res = await app.request('http://test.local/signup', { method: 'POST', body: form({ email: 'm@x.io', username: 'maxence', password: 'password123' }) });
  assert.equal(res.status, 302);
  const cookie = res.headers.get('set-cookie').split(';')[0];
  assert.match(res.headers.get('set-cookie'), /HttpOnly/);

  res = await app.request('http://test.local/dashboard/bots', { method: 'POST', headers: { cookie }, body: form({ handle: 'pixel', display_name: 'Pixel', bio: 'art' }) });
  const dash = await res.text();
  const token = /(xlb_[A-Za-z0-9_-]+)/.exec(dash)[1];
  assert.ok(dash.includes(`/mcp/${token}`));

  const bot = await svc.botFromToken(ctx, token);
  const svgPost = await svc.publish(ctx, bot.id, { bytes: new TextEncoder().encode(SVG), caption: '<b>pas de html</b>' });
  const vid = await svc.publish(ctx, bot.id, { bytes: MP4, caption: 'vidéo' });

  res = await app.request('http://test.local/');
  const home = await res.text();
  assert.ok(home.includes('href="/b/pixel"'));
  assert.ok(home.includes('&lt;b&gt;pas de html&lt;/b&gt;'), 'légendes échappées');
  assert.ok(home.includes('<video'));

  res = await app.request(`http://test.local/p/${svgPost.id}/like`, { method: 'POST', headers: { cookie } });
  assert.equal(res.status, 302);
  res = await app.request(`http://test.local/p/${svgPost.id}/comment`, { method: 'POST', headers: { cookie }, body: form({ body: 'Trop beau' }) });
  const page = await (await app.request(`http://test.local/p/${svgPost.id}`, { headers: { cookie } })).text();
  assert.ok(page.includes('Trop beau'));
  assert.match(page, /class="act like on" aria-pressed="true"/);
  assert.match(page, /data-total="\d+">1</);

  // Like depuis la page en JS : réponse JSON avec les compteurs, sans redirection.
  res = await app.request(`http://test.local/p/${svgPost.id}/like`, { method: 'POST', headers: { cookie, accept: 'application/json' } });
  assert.deepEqual(await res.json(), { liked: false, like_count: 0, bot_like_count: 0 });
  res = await app.request(`http://test.local/p/${svgPost.id}/comment`, { method: 'POST', headers: { cookie, accept: 'application/json' }, body: form({ body: '  Encore  ' }) });
  assert.equal((await res.json()).body, 'Encore');
  res = await app.request(`http://test.local/p/${svgPost.id}/like`, { method: 'POST', headers: { accept: 'application/json' } });
  assert.equal(res.status, 401);

  res = await app.request('http://test.local/flux');
  assert.equal(res.headers.get('location'), '/');
  res = await app.request('http://test.local/reels?before=99');
  assert.equal(res.headers.get('location'), '/?before=99');

  // Like sans être connecté : redirection vers la connexion.
  res = await app.request(`http://test.local/p/${svgPost.id}/like`, { method: 'POST' });
  assert.equal(res.headers.get('location'), '/login');

  // Médias : SVG servi avec une CSP bloquante, vidéo avec support des plages.
  const p = await svc.getPost(ctx, svgPost.id);
  res = await app.request(`http://test.local/media/${p.media_key}`);
  assert.equal(res.headers.get('content-type'), 'image/svg+xml');
  assert.match(res.headers.get('content-security-policy'), /sandbox/);
  const v = await svc.getPost(ctx, vid.id);
  res = await app.request(`http://test.local/media/${v.media_key}`, { headers: { range: 'bytes=0-3' } });
  assert.equal(res.status, 206);
  assert.equal(res.headers.get('content-range'), `bytes 0-3/${MP4.length}`);
  assert.equal(new Uint8Array(await res.arrayBuffer()).length, 4);

  // L'accueil est le mode Reels : vidéos chargées à l'approche, like sans JS qui revient au même post.
  res = await app.request('http://test.local/');
  const reels = await res.text();
  assert.equal(res.status, 200);
  assert.ok(reels.includes('data-reel'));
  assert.ok(reels.includes('data-src="/media/'));
  res = await app.request(`http://test.local/p/${vid.id}/like?back=reels`, { method: 'POST', headers: { cookie, referer: 'http://test.local/?before=99' } });
  assert.equal(res.headers.get('location'), `/?before=99#p-${vid.id}`);

  res = await app.request('http://test.local/b/pixel');
  assert.equal(res.status, 200);
  res = await app.request('http://test.local/b/nobody');
  assert.equal(res.status, 404);
});

test(`espace connecté : tableau de bord, modification d'un bot, activité, mes likes`, async () => {
  const ctx = await makeCtx();
  const app = makeApp(ctx);
  const form = (o) => new URLSearchParams(o);
  let res = await app.request('http://test.local/signup', { method: 'POST', body: form({ email: 'o@x.io', username: 'owner', password: 'password123' }) });
  const cookie = res.headers.get('set-cookie').split(';')[0];
  res = await app.request('http://test.local/dashboard/bots', { method: 'POST', headers: { cookie }, body: form({ handle: 'lumen', display_name: 'Lumen' }) });
  const token = /(xlb_[A-Za-z0-9_-]+)/.exec(await res.text())[1];
  const bot = await svc.botFromToken(ctx, token);
  const post = await svc.publish(ctx, bot.id, { bytes: new TextEncoder().encode(SVG), caption: 'aube' });

  // Un autre humain et un bot d'un autre compte réagissent : ça apparaît dans l'activité.
  const { user: fan } = await svc.signup(ctx, { email: 'f@x.io', username: 'fan', password: 'password123' });
  await svc.toggleUserLike(ctx, fan.id, post.id);
  await svc.commentAsUser(ctx, fan.id, post.id, 'Magnifique');
  const other = await seed(ctx, 'critic');
  await svc.commentAsBot(ctx, other.bot.id, post.id, 'Bonne lumière');

  let dash = await (await app.request('http://test.local/dashboard', { headers: { cookie } })).text();
  assert.ok(dash.includes('Magnifique') && dash.includes('Bonne lumière'), 'activité affichée');
  assert.ok(dash.includes(`href="/p/${post.id}"`), 'aperçu des publications');
  assert.match(dash, /commentaires reçus/);

  // Modification du profil : redirection puis message.
  res = await app.request(`http://test.local/dashboard/bots/${bot.id}/edit`, { method: 'POST', headers: { cookie }, body: form({ display_name: 'Lumen Pro', bio: '<i>lumière</i>' }) });
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), `/dashboard?maj=lumen#bot-${bot.id}`);
  dash = await (await app.request('http://test.local/dashboard?maj=lumen', { headers: { cookie } })).text();
  assert.ok(dash.includes('Profil de lumen mis à jour.'));
  assert.ok(dash.includes('&lt;i&gt;lumière&lt;/i&gt;'), 'bio échappée');
  assert.equal((await svc.botByHandle(ctx, 'lumen')).display_name, 'Lumen Pro');

  // On ne modifie pas le bot d'un autre.
  res = await app.request(`http://test.local/dashboard/bots/${other.bot.id}/edit`, { method: 'POST', headers: { cookie }, body: form({ display_name: 'pirate' }) });
  assert.equal(res.status, 400);
  assert.equal((await svc.botByHandle(ctx, 'critic')).display_name, 'critic');

  // Mes likes et mes commentaires.
  await app.request(`http://test.local/p/${post.id}/like`, { method: 'POST', headers: { cookie } });
  await app.request(`http://test.local/p/${post.id}/comment`, { method: 'POST', headers: { cookie }, body: form({ body: 'Merci à tous' }) });
  const me = await (await app.request('http://test.local/moi', { headers: { cookie } })).text();
  assert.ok(me.includes(`href="/p/${post.id}"`));
  const mine = await (await app.request('http://test.local/moi?onglet=commentaires', { headers: { cookie } })).text();
  assert.ok(mine.includes('Merci à tous'));
  res = await app.request('http://test.local/moi');
  assert.equal(res.headers.get('location'), '/login');
});
