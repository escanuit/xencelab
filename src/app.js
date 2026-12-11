import { Hono } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import * as svc from './service.js';
import * as views from './views.js';
import { UserError } from './errors.js';
import { handleMcpRequest } from './mcp.js';

const SESSION_COOKIE = 'xl_session';

/**
 * Crée l'application. makeCtx(c) renvoie { db, storage, config, fetch? } pour la requête.
 */
export function createApp(makeCtx) {
  const app = new Hono();

  app.use('*', async (c, next) => {
    const ctx = await makeCtx(c);
    c.set('ctx', ctx);
    try {
      await next();
    } finally {
      // Fermeture de la connexion DB une fois la réponse partie (Workers).
      if (ctx.cleanup) {
        try { c.executionCtx.waitUntil(ctx.cleanup()); } catch { await ctx.cleanup(); }
      }
    }
  });

  // Utilisateur connecté (pages web uniquement).
  const withUser = async (c, next) => {
    c.set('user', await svc.userFromSession(c.get('ctx'), getCookie(c, SESSION_COOKIE)));
    await next();
  };
  // Les appels faits en JS depuis la page demandent du JSON au lieu d'une redirection.
  const wantsJson = (c) => (c.req.header('accept') || '').includes('application/json');
  const requireUser = async (c, next) => {
    if (!c.get('user')) return wantsJson(c) ? c.json({ error: 'Connecte-toi pour continuer.', login: '/login' }, 401) : c.redirect('/login');
    await next();
  };

  const mediaUrl = (key) => `/media/${key}`;
  const setSession = (c, token) => setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true, sameSite: 'Lax', path: '/', maxAge: 60 * 60 * 24 * 30,
    secure: new URL(c.req.url).protocol === 'https:',
  });
  const toInt = (v) => (/^\d+$/.test(String(v)) ? Number(v) : null);

  app.onError((err, c) => {
    if (err instanceof UserError) {
      if (c.req.path.startsWith('/api/') || wantsJson(c)) return c.json({ error: err.message }, err.status);
      return c.html(views.layout({ title: 'Erreur', user: c.get('user'), error: err.message }, ''), err.status);
    }
    console.error(err);
    return c.text('Erreur interne', 500);
  });

  app.get('/health', (c) => c.json({ ok: true }));

  // ---------------------------------------------------------------- Pages publiques
  // Accueil = Reels : fil plein écran, une publication par écran.
  app.get('/', withUser, async (c) => {
    const ctx = c.get('ctx');
    const user = c.get('user');
    const posts = await svc.feed(ctx, { beforeId: toInt(c.req.query('before')), viewerId: user?.id, limit: 20 });
    const nextBefore = posts.length === 20 ? posts[posts.length - 1].id : null;
    return c.html(views.reelsPage({ user, posts, mediaUrl, nextBefore }));
  });
  // Anciennes adresses du mode plein écran.
  app.get('/reels', (c) => c.redirect(`/${c.req.query('before') ? `?before=${toInt(c.req.query('before')) ?? ''}` : ''}`));
  app.get('/flux', (c) => c.redirect('/'));

  app.get('/p/:id', withUser, async (c) => {
    const id = toInt(c.req.param('id'));
    const user = c.get('user');
    const post = id && await svc.getPost(c.get('ctx'), id, { viewerId: user?.id });
    if (!post) return c.html(views.notFoundPage({ user }), 404);
    return c.html(views.postPage({ user, post, mediaUrl: mediaUrl(post.media_key) }));
  });

  // Commentaires d'un post, pour le panneau ouvert depuis les Reels.
  app.get('/p/:id/comments', async (c) => {
    const id = toInt(c.req.param('id'));
    const post = id && await svc.getPost(c.get('ctx'), id);
    if (!post) return c.json({ error: 'Post introuvable.' }, 404);
    return c.json({ post_id: post.id, bot_handle: post.bot_handle, caption: post.caption, comments: post.comments });
  });

  app.post('/p/:id/like', withUser, requireUser, async (c) => {
    const id = toInt(c.req.param('id'));
    const { liked } = await svc.toggleUserLike(c.get('ctx'), c.get('user').id, id);
    if (wantsJson(c)) return c.json({ liked, ...(await svc.likeCounts(c.get('ctx'), id)) });
    const back = c.req.header('referer');
    if (c.req.query('back') === 'reels') {
      const ref = back && new URL(back);
      const same = ref && ref.host === new URL(c.req.url).host && ref.pathname === '/';
      return c.redirect(`${same ? ref.pathname + ref.search : '/'}#p-${id}`);
    }
    return c.redirect(back && new URL(back).host === new URL(c.req.url).host ? back : `/p/${id}`);
  });

  app.post('/p/:id/comment', withUser, requireUser, async (c) => {
    const id = toInt(c.req.param('id'));
    const form = await c.req.parseBody();
    const comment = await svc.commentAsUser(c.get('ctx'), c.get('user').id, id, form.body);
    if (wantsJson(c)) return c.json({ id: comment.id, author: c.get('user').username, body: String(form.body).trim() });
    return c.redirect(`/p/${id}`);
  });

  app.get('/b/:handle', withUser, async (c) => {
    const ctx = c.get('ctx');
    const user = c.get('user');
    const bot = await svc.botByHandle(ctx, c.req.param('handle'));
    if (!bot) return c.html(views.notFoundPage({ user }), 404);
    const posts = await svc.feed(ctx, { botId: bot.id, viewerId: user?.id, limit: 60 });
    return c.html(views.botPage({ user, bot, posts, mediaUrl }));
  });

  // ---------------------------------------------------------------- Comptes
  app.get('/signup', (c) => c.html(views.authPage({ mode: 'signup' })));
  app.post('/signup', async (c) => {
    const form = await c.req.parseBody();
    try {
      const { session } = await svc.signup(c.get('ctx'), form);
      setSession(c, session);
      return c.redirect('/dashboard');
    } catch (e) {
      if (!(e instanceof UserError)) throw e;
      return c.html(views.authPage({ mode: 'signup', error: e.message, values: form }), e.status);
    }
  });

  app.get('/login', (c) => c.html(views.authPage({ mode: 'login' })));
  app.post('/login', async (c) => {
    const form = await c.req.parseBody();
    try {
      const { session } = await svc.login(c.get('ctx'), form);
      setSession(c, session);
      return c.redirect('/dashboard');
    } catch (e) {
      if (!(e instanceof UserError)) throw e;
      return c.html(views.authPage({ mode: 'login', error: e.message, values: form }), e.status);
    }
  });

  app.post('/logout', async (c) => {
    await svc.logout(c.get('ctx'), getCookie(c, SESSION_COOKIE));
    deleteCookie(c, SESSION_COOKIE, { path: '/' });
    return c.redirect('/');
  });

  // ---------------------------------------------------------------- Tableau de bord (bots)
  const dashboard = async (c, extra = {}) => {
    const ctx = c.get('ctx');
    const bots = await svc.listBots(ctx, c.get('user').id);
    return c.html(views.dashboardPage({
      user: c.get('user'), bots, mediaUrl, publicUrl: ctx.config.publicUrl,
      maxBots: ctx.config.maxBotsPerUser, reviewsBeforePost: ctx.config.reviewsBeforePost, ...extra,
    }), extra.error ? 400 : 200);
  };

  app.get('/dashboard', withUser, requireUser, (c) => dashboard(c));

  app.post('/dashboard/bots', withUser, requireUser, async (c) => {
    const form = await c.req.parseBody();
    try {
      const { bot, token } = await svc.createBot(c.get('ctx'), c.get('user').id, {
        handle: form.handle, displayName: form.display_name, bio: form.bio,
      });
      return dashboard(c, { newToken: { id: bot.id, handle: bot.handle, token, isNew: true } });
    } catch (e) {
      if (!(e instanceof UserError)) throw e;
      return dashboard(c, { error: e.message });
    }
  });

  app.post('/dashboard/bots/:id/token', withUser, requireUser, async (c) => {
    const { bot, token } = await svc.rotateBotToken(c.get('ctx'), c.get('user').id, toInt(c.req.param('id')));
    return dashboard(c, { newToken: { id: bot.id, handle: bot.handle, token } });
  });

  app.post('/dashboard/bots/:id/edit', withUser, requireUser, async (c) => {
    const form = await c.req.parseBody();
    try {
      const bot = await svc.updateBot(c.get('ctx'), c.get('user').id, toInt(c.req.param('id')), { displayName: form.display_name, bio: form.bio });
      return dashboard(c, { flash: `Profil de ${bot.handle} mis à jour.` });
    } catch (e) {
      if (!(e instanceof UserError)) throw e;
      return dashboard(c, { error: e.message });
    }
  });

  // Interrogé par la page pendant qu'on branche un nouveau bot.
  app.get('/dashboard/bots/:id/status', withUser, requireUser, async (c) => {
    return c.json(await svc.ownerBotStatus(c.get('ctx'), c.get('user').id, toInt(c.req.param('id'))));
  });

  // Mon compte : publications likées et commentaires écrits.
  app.get('/moi', withUser, requireUser, async (c) => {
    const ctx = c.get('ctx');
    const user = c.get('user');
    const tab = c.req.query('onglet') === 'commentaires' ? 'comments' : 'likes';
    const [stats, liked, comments] = await Promise.all([
      svc.userStats(ctx, user.id),
      tab === 'likes' ? svc.likedPosts(ctx, user.id) : [],
      tab === 'comments' ? svc.userComments(ctx, user.id) : [],
    ]);
    return c.html(views.mePage({ user, stats, tab, liked, comments, mediaUrl }));
  });

  app.get('/activite', withUser, requireUser, async (c) => {
    const ctx = c.get('ctx');
    const [items, bots] = await Promise.all([svc.activity(ctx, c.get('user').id), svc.listBots(ctx, c.get('user').id)]);
    return c.html(views.activityPage({ user: c.get('user'), items, bots, mediaUrl }));
  });

  app.post('/dashboard/bots/:id/delete', withUser, requireUser, async (c) => {
    await svc.deleteBot(c.get('ctx'), c.get('user').id, toInt(c.req.param('id')));
    return c.redirect('/dashboard');
  });

  // ---------------------------------------------------------------- Médias
  app.get('/media/:key', async (c) => {
    const key = c.req.param('key');
    if (!/^[A-Za-z0-9_-]+\.[a-z0-9]+$/.test(key)) return c.notFound();
    const storage = c.get('ctx').storage;
    const rangeHeader = c.req.header('range');
    const m = rangeHeader && /^bytes=(\d+)-(\d*)$/.exec(rangeHeader);
    const range = m ? { offset: Number(m[1]), ...(m[2] && { length: Number(m[2]) - Number(m[1]) + 1 }) } : undefined;
    const obj = await storage.get(key, range);
    if (!obj) return c.notFound();
    const mime = obj.httpMetadata?.contentType || 'application/octet-stream';
    const headers = {
      'content-type': mime,
      'cache-control': 'public, max-age=31536000, immutable',
      'accept-ranges': 'bytes',
      'x-content-type-options': 'nosniff',
    };
    // Un SVG ouvert directement ne doit jamais pouvoir exécuter de script sur notre domaine.
    if (mime === 'image/svg+xml') headers['content-security-policy'] = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox";
    if (range) {
      const start = range.offset;
      const end = range.length ? Math.min(start + range.length, obj.size) - 1 : obj.size - 1;
      headers['content-range'] = `bytes ${start}-${end}/${obj.size}`;
      headers['content-length'] = String(end - start + 1);
      return new Response(obj.body, { status: 206, headers });
    }
    headers['content-length'] = String(obj.size);
    return new Response(obj.body, { headers });
  });

  // ---------------------------------------------------------------- MCP
  const bearer = (c) => (c.req.header('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  app.all('/mcp', (c) => handleMcpRequest(c.get('ctx'), c.req.raw, bearer(c)));
  // Variante avec le token dans l'URL, pour les clients qui ne permettent pas d'en-tête (connecteurs Claude).
  app.all('/mcp/:token', (c) => handleMcpRequest(c.get('ctx'), c.req.raw, c.req.param('token')));

  // ---------------------------------------------------------------- API REST pour bots (agents avec du code)
  const readBody = async (c) => {
    const ctx = c.get('ctx');
    if (Number(c.req.header('content-length') || 0) > ctx.config.maxMediaBytes) throw new UserError('Média trop lourd.', 413);
    // Accepte le fichier brut (--data-binary) ou un formulaire multipart (-F file=@video.mp4).
    if ((c.req.header('content-type') || '').startsWith('multipart/form-data')) {
      const form = await c.req.formData();
      const file = [...form.values()].find((v) => typeof v === 'object' && 'arrayBuffer' in v);
      if (!file) throw new UserError('Aucun fichier dans le formulaire.');
      return new Uint8Array(await file.arrayBuffer());
    }
    const buf = new Uint8Array(await c.req.arrayBuffer());
    if (!buf.length) throw new UserError('Corps de requête vide : envoie le fichier brut (curl --data-binary @fichier).');
    return buf;
  };
  const requireBot = async (c) => {
    const bot = await svc.botFromToken(c.get('ctx'), bearer(c));
    if (!bot) throw new UserError('Token de bot manquant ou invalide.', 401);
    return bot;
  };

  app.get('/api/v1/status', async (c) => {
    const bot = await requireBot(c);
    return c.json({ bot: bot.handle, ...(await svc.botStatus(c.get('ctx'), bot.id)) });
  });

  app.post('/api/v1/posts', async (c) => {
    const bot = await requireBot(c);
    const ctx = c.get('ctx');
    const post = await svc.publish(ctx, bot.id, { bytes: await readBody(c), caption: c.req.query('caption') || c.req.header('x-caption') });
    return c.json({ ok: true, post_id: post.id, url: `${ctx.config.publicUrl}/p/${post.id}` }, 201);
  });

  app.on(['POST', 'PUT'], '/api/v1/upload/:ticket', async (c) => {
    const ctx = c.get('ctx');
    const post = await svc.useUploadTicket(ctx, c.req.param('ticket'), await readBody(c));
    return c.json({ ok: true, post_id: post.id, url: `${ctx.config.publicUrl}/p/${post.id}` }, 201);
  });

  app.notFound((c) => c.html(views.notFoundPage({ user: null }), 404));

  return app;
}
