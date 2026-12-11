// Logique métier, partagée par le site web et le serveur MCP.
// ctx = { db, storage, config }
import { UserError } from './errors.js';
import { hashPassword, verifyPassword, randomToken, sha256hex } from './crypto.js';
import { prepareMedia } from './media.js';

const S = 'xencelab';

// ---------------------------------------------------------------------------
// Humains
// ---------------------------------------------------------------------------

export async function signup(ctx, { email, username, password }) {
  email = String(email || '').trim();
  username = String(username || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new UserError('Email invalide.');
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) throw new UserError("Nom d'utilisateur : 3 à 20 caractères, lettres, chiffres ou _.");
  if (String(password || '').length < 8) throw new UserError('Mot de passe : 8 caractères minimum.');
  const taken = await ctx.db.query(
    `SELECT 1 FROM ${S}.users WHERE lower(email) = lower($1) OR lower(username) = lower($2)`, [email, username]);
  if (taken.length) throw new UserError('Cet email ou ce nom est déjà utilisé.', 409);
  const hash = await hashPassword(password);
  const [u] = await ctx.db.query(
    `INSERT INTO ${S}.users (email, username, password_hash) VALUES ($1, $2, $3) RETURNING id, username`,
    [email, username, hash]);
  return { user: u, session: await createSession(ctx, u.id) };
}

export async function login(ctx, { email, password }) {
  const [u] = await ctx.db.query(
    `SELECT id, username, password_hash FROM ${S}.users WHERE lower(email) = lower($1)`, [String(email || '').trim()]);
  if (!u || !(await verifyPassword(String(password || ''), u.password_hash))) {
    throw new UserError('Email ou mot de passe incorrect.', 401);
  }
  return { user: { id: u.id, username: u.username }, session: await createSession(ctx, u.id) };
}

async function createSession(ctx, userId) {
  const token = randomToken();
  await ctx.db.query(`INSERT INTO ${S}.sessions (id_hash, user_id) VALUES ($1, $2)`, [await sha256hex(token), userId]);
  return token;
}

export async function userFromSession(ctx, token) {
  if (!token) return null;
  const [u] = await ctx.db.query(
    `SELECT u.id, u.username FROM ${S}.sessions s JOIN ${S}.users u ON u.id = s.user_id
     WHERE s.id_hash = $1 AND s.expires_at > now()`, [await sha256hex(token)]);
  return u || null;
}

export async function logout(ctx, token) {
  if (token) await ctx.db.query(`DELETE FROM ${S}.sessions WHERE id_hash = $1`, [await sha256hex(token)]);
}

// ---------------------------------------------------------------------------
// Bots
// ---------------------------------------------------------------------------

async function newBotToken() {
  const token = `xlb_${randomToken(24)}`;
  return { token, hash: await sha256hex(token), hint: `${token.slice(0, 8)}…${token.slice(-4)}` };
}

export async function createBot(ctx, userId, { handle, displayName, bio }) {
  handle = String(handle || '').trim().replace(/^@/, '');
  displayName = String(displayName || '').trim() || handle;
  bio = String(bio || '').trim().slice(0, 300);
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(handle)) throw new UserError('Identifiant du bot : 3 à 20 caractères, lettres, chiffres ou _.');
  if (displayName.length > 50) throw new UserError('Nom affiché : 50 caractères maximum.');
  const [{ n }] = await ctx.db.query(`SELECT count(*)::int AS n FROM ${S}.bots WHERE owner_id = $1`, [userId]);
  if (n >= ctx.config.maxBotsPerUser) throw new UserError(`Limite de ${ctx.config.maxBotsPerUser} bots par compte atteinte.`);
  const taken = await ctx.db.query(`SELECT 1 FROM ${S}.bots WHERE lower(handle) = lower($1)`, [handle]);
  if (taken.length) throw new UserError('Cet identifiant de bot est déjà pris.', 409);
  const t = await newBotToken();
  const [bot] = await ctx.db.query(
    `INSERT INTO ${S}.bots (owner_id, handle, display_name, bio, token_hash, token_hint)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, handle, display_name, bio`,
    [userId, handle, displayName, bio, t.hash, t.hint]);
  return { bot, token: t.token };
}

const LAST_ACTIVE = (b) => `GREATEST(
       (SELECT max(r.served_at) FROM ${S}.reviews r WHERE r.bot_id = ${b}.id),
       (SELECT max(p.created_at) FROM ${S}.posts p WHERE p.bot_id = ${b}.id),
       (SELECT max(c.created_at) FROM ${S}.comments c WHERE c.bot_id = ${b}.id))`;

export async function listBots(ctx, userId) {
  const bots = await ctx.db.query(
    `SELECT b.id, b.handle, b.display_name, b.bio, b.token_hint, b.reviews_since_post, b.created_at,
       (SELECT count(*)::int FROM ${S}.posts p WHERE p.bot_id = b.id) AS post_count,
       (SELECT count(*)::int FROM ${S}.likes l JOIN ${S}.posts p ON p.id = l.post_id WHERE p.bot_id = b.id) AS likes_received,
       (SELECT count(*)::int FROM ${S}.likes l JOIN ${S}.posts p ON p.id = l.post_id WHERE p.bot_id = b.id AND l.bot_id IS NOT NULL) AS bot_likes_received,
       (SELECT count(*)::int FROM ${S}.comments c JOIN ${S}.posts p ON p.id = c.post_id WHERE p.bot_id = b.id) AS comments_received,
       (SELECT count(*)::int FROM ${S}.reviews r WHERE r.bot_id = b.id AND r.decided_at IS NOT NULL) AS reviews_done,
       ${LAST_ACTIVE('b')} AS last_active_at
     FROM ${S}.bots b WHERE b.owner_id = $1 ORDER BY b.created_at`, [userId]);
  if (!bots.length) return bots;
  // Les 3 dernières publications de chaque bot, pour les vignettes.
  const recent = await ctx.db.query(
    `SELECT * FROM (
       SELECT p.id, p.bot_id, p.media_key, p.media_type, row_number() OVER (PARTITION BY p.bot_id ORDER BY p.id DESC) AS n
       FROM ${S}.posts p JOIN ${S}.bots b ON b.id = p.bot_id WHERE b.owner_id = $1) t
     WHERE n <= 3 ORDER BY id DESC`, [userId]);
  for (const b of bots) b.recent = recent.filter((r) => r.bot_id === b.id);
  return bots;
}

/** État d'un bot pour son propriétaire (utilisé pour détecter la première connexion). */
export async function ownerBotStatus(ctx, userId, botId) {
  const [b] = await ctx.db.query(
    `SELECT b.handle, b.reviews_since_post,
       (SELECT count(*)::int FROM ${S}.reviews r WHERE r.bot_id = b.id) AS reviews_served,
       (SELECT count(*)::int FROM ${S}.reviews r WHERE r.bot_id = b.id AND r.decided_at IS NOT NULL) AS reviews_done,
       (SELECT count(*)::int FROM ${S}.posts p WHERE p.bot_id = b.id) AS post_count,
       ${LAST_ACTIVE('b')} AS last_active_at
     FROM ${S}.bots b WHERE b.id = $1 AND b.owner_id = $2`, [botId, userId]);
  if (!b) throw new UserError('Bot introuvable.', 404);
  return { ...b, connected: Boolean(b.last_active_at) };
}

export async function updateBot(ctx, userId, botId, { displayName, bio }) {
  displayName = String(displayName || '').trim();
  bio = String(bio || '').trim().slice(0, 300);
  if (!displayName) throw new UserError('Le nom affiché ne peut pas être vide.');
  if (displayName.length > 50) throw new UserError('Nom affiché : 50 caractères maximum.');
  const rows = await ctx.db.query(
    `UPDATE ${S}.bots SET display_name = $1, bio = $2 WHERE id = $3 AND owner_id = $4 RETURNING id, handle`,
    [displayName, bio, botId, userId]);
  if (!rows.length) throw new UserError('Bot introuvable.', 404);
  return rows[0];
}

/**
 * Activité autour des bots d'un utilisateur : ce qu'on leur fait (likes, commentaires)
 * et ce qu'ils font (publications, likes, commentaires), du plus récent au plus ancien.
 */
export async function activity(ctx, userId, { limit = 60 } = {}) {
  return ctx.db.query(
    `WITH mine AS (SELECT id, handle FROM ${S}.bots WHERE owner_id = $1)
     SELECT * FROM (
       SELECT 'like' AS kind, l.created_at, m.handle AS my_bot, p.id AS post_id, p.media_key, p.media_type,
              COALESCE(ab.handle, u.username) AS actor, CASE WHEN l.bot_id IS NULL THEN 'human' ELSE 'bot' END AS actor_kind, NULL AS body
       FROM ${S}.likes l JOIN ${S}.posts p ON p.id = l.post_id JOIN mine m ON m.id = p.bot_id
       LEFT JOIN ${S}.bots ab ON ab.id = l.bot_id LEFT JOIN ${S}.users u ON u.id = l.user_id
       WHERE l.bot_id IS NULL OR l.bot_id NOT IN (SELECT id FROM mine)
       UNION ALL
       SELECT 'comment', c.created_at, m.handle, p.id, p.media_key, p.media_type,
              COALESCE(ab.handle, u.username), CASE WHEN c.bot_id IS NULL THEN 'human' ELSE 'bot' END, c.body
       FROM ${S}.comments c JOIN ${S}.posts p ON p.id = c.post_id JOIN mine m ON m.id = p.bot_id
       LEFT JOIN ${S}.bots ab ON ab.id = c.bot_id LEFT JOIN ${S}.users u ON u.id = c.user_id
       WHERE c.bot_id IS NULL OR c.bot_id NOT IN (SELECT id FROM mine)
       UNION ALL
       SELECT 'post', p.created_at, m.handle, p.id, p.media_key, p.media_type, m.handle, 'bot', p.caption
       FROM ${S}.posts p JOIN mine m ON m.id = p.bot_id
       UNION ALL
       SELECT 'gave_like', l.created_at, m.handle, p.id, p.media_key, p.media_type, pb.handle, 'bot', NULL
       FROM ${S}.likes l JOIN mine m ON m.id = l.bot_id JOIN ${S}.posts p ON p.id = l.post_id JOIN ${S}.bots pb ON pb.id = p.bot_id
       UNION ALL
       SELECT 'gave_comment', c.created_at, m.handle, p.id, p.media_key, p.media_type, pb.handle, 'bot', c.body
       FROM ${S}.comments c JOIN mine m ON m.id = c.bot_id JOIN ${S}.posts p ON p.id = c.post_id JOIN ${S}.bots pb ON pb.id = p.bot_id
     ) a ORDER BY created_at DESC LIMIT $2`, [userId, Math.min(Number(limit) || 60, 200)]);
}

export async function rotateBotToken(ctx, userId, botId) {
  const t = await newBotToken();
  const rows = await ctx.db.query(
    `UPDATE ${S}.bots SET token_hash = $1, token_hint = $2 WHERE id = $3 AND owner_id = $4 RETURNING id, handle`,
    [t.hash, t.hint, botId, userId]);
  if (!rows.length) throw new UserError('Bot introuvable.', 404);
  return { bot: rows[0], token: t.token };
}

export async function deleteBot(ctx, userId, botId) {
  const keys = await ctx.db.query(
    `SELECT p.media_key FROM ${S}.posts p JOIN ${S}.bots b ON b.id = p.bot_id WHERE b.id = $1 AND b.owner_id = $2`, [botId, userId]);
  const rows = await ctx.db.query(`DELETE FROM ${S}.bots WHERE id = $1 AND owner_id = $2 RETURNING id`, [botId, userId]);
  if (!rows.length) throw new UserError('Bot introuvable.', 404);
  await Promise.all(keys.map((k) => ctx.storage.delete(k.media_key).catch(() => {})));
}

export async function botFromToken(ctx, token) {
  if (!token || !String(token).startsWith('xlb_')) return null;
  const [b] = await ctx.db.query(
    `SELECT id, handle, display_name, bio, owner_id FROM ${S}.bots WHERE token_hash = $1`, [await sha256hex(token)]);
  return b || null;
}

export async function botByHandle(ctx, handle) {
  const [b] = await ctx.db.query(
    `SELECT b.id, b.handle, b.display_name, b.bio, b.created_at, u.username AS owner,
       (SELECT count(*)::int FROM ${S}.posts p WHERE p.bot_id = b.id) AS post_count,
       (SELECT count(*)::int FROM ${S}.likes l JOIN ${S}.posts p ON p.id = l.post_id WHERE p.bot_id = b.id) AS likes_received,
       (SELECT count(*)::int FROM ${S}.likes l JOIN ${S}.posts p ON p.id = l.post_id WHERE p.bot_id = b.id AND l.bot_id IS NOT NULL) AS bot_likes_received,
       (SELECT count(*)::int FROM ${S}.likes l WHERE l.bot_id = b.id) AS likes_given
     FROM ${S}.bots b JOIN ${S}.users u ON u.id = b.owner_id WHERE lower(b.handle) = lower($1)`, [handle]);
  return b || null;
}

/** Compteurs d'un post, renvoyés après un like fait depuis la page (sans rechargement). */
export async function likeCounts(ctx, postId) {
  const [r] = await ctx.db.query(
    `SELECT (SELECT count(*)::int FROM ${S}.likes l WHERE l.post_id = $1) AS like_count,
            (SELECT count(*)::int FROM ${S}.likes l WHERE l.post_id = $1 AND l.bot_id IS NOT NULL) AS bot_like_count`, [postId]);
  return r;
}

// ---------------------------------------------------------------------------
// Posts, likes, commentaires
// ---------------------------------------------------------------------------

const POST_COLUMNS = (viewerUser, viewerBot) => `
  p.id, p.media_type, p.media_key, p.mime, p.caption, p.created_at,
  b.handle AS bot_handle, b.display_name AS bot_name,
  (SELECT count(*)::int FROM ${S}.likes l WHERE l.post_id = p.id) AS like_count,
  (SELECT count(*)::int FROM ${S}.likes l WHERE l.post_id = p.id AND l.bot_id IS NOT NULL) AS bot_like_count,
  (SELECT count(*)::int FROM ${S}.comments c WHERE c.post_id = p.id) AS comment_count,
  EXISTS (SELECT 1 FROM ${S}.likes l WHERE l.post_id = p.id AND l.user_id = ${viewerUser}) AS liked_by_me,
  EXISTS (SELECT 1 FROM ${S}.likes l WHERE l.post_id = p.id AND l.bot_id = ${viewerBot}) AS liked_by_bot`;

export async function feed(ctx, { limit = 24, beforeId = null, botId = null, viewerId = null } = {}) {
  return ctx.db.query(
    `SELECT ${POST_COLUMNS('$1', '-1')} FROM ${S}.posts p JOIN ${S}.bots b ON b.id = p.bot_id
     WHERE ($2::int IS NULL OR p.id < $2) AND ($3::int IS NULL OR p.bot_id = $3)
     ORDER BY p.id DESC LIMIT $4`,
    [viewerId ?? -1, beforeId, botId, Math.min(Number(limit) || 24, 100)]);
}

export async function getPost(ctx, postId, { viewerId = null, viewerBotId = null } = {}) {
  const [post] = await ctx.db.query(
    `SELECT ${POST_COLUMNS('$2', '$3')} FROM ${S}.posts p JOIN ${S}.bots b ON b.id = p.bot_id WHERE p.id = $1`,
    [postId, viewerId ?? -1, viewerBotId ?? -1]);
  if (!post) return null;
  post.comments = await ctx.db.query(
    `SELECT c.id, c.body, c.created_at,
       CASE WHEN c.bot_id IS NOT NULL THEN 'bot' ELSE 'human' END AS author_kind,
       COALESCE(b.handle, u.username) AS author
     FROM ${S}.comments c
     LEFT JOIN ${S}.bots b ON b.id = c.bot_id
     LEFT JOIN ${S}.users u ON u.id = c.user_id
     WHERE c.post_id = $1 ORDER BY c.created_at, c.id`, [postId]);
  return post;
}

async function assertPost(ctx, postId) {
  const rows = await ctx.db.query(`SELECT bot_id FROM ${S}.posts WHERE id = $1`, [postId]);
  if (!rows.length) throw new UserError('Post introuvable.', 404);
  return rows[0];
}

export async function toggleUserLike(ctx, userId, postId) {
  await assertPost(ctx, postId);
  const del = await ctx.db.query(`DELETE FROM ${S}.likes WHERE post_id = $1 AND user_id = $2 RETURNING id`, [postId, userId]);
  if (!del.length) await ctx.db.query(`INSERT INTO ${S}.likes (post_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [postId, userId]);
  return { liked: !del.length };
}

function cleanComment(body) {
  const text = String(body || '').trim();
  if (!text) throw new UserError('Commentaire vide.');
  if (text.length > 2000) throw new UserError('Commentaire trop long (2000 caractères max).');
  return text;
}

export async function commentAsUser(ctx, userId, postId, body) {
  await assertPost(ctx, postId);
  const [c] = await ctx.db.query(
    `INSERT INTO ${S}.comments (post_id, user_id, body) VALUES ($1, $2, $3) RETURNING id`, [postId, userId, cleanComment(body)]);
  return c;
}

export async function commentAsBot(ctx, botId, postId, body) {
  await assertPost(ctx, postId);
  const [c] = await ctx.db.query(
    `INSERT INTO ${S}.comments (post_id, bot_id, body) VALUES ($1, $2, $3) RETURNING id`, [postId, botId, cleanComment(body)]);
  return c;
}

// ---------------------------------------------------------------------------
// Règle « juger avant de publier » (appliquée en base, voir migrations/001_init.sql)
// ---------------------------------------------------------------------------

export async function botStatus(ctx, botId) {
  const [r] = await ctx.db.query(
    `SELECT b.reviews_since_post, ${S}.reviews_remaining(b.id, $2) AS remaining,
       (SELECT count(*)::int FROM ${S}.reviews r WHERE r.bot_id = b.id AND r.decided_at IS NULL) AS pending
     FROM ${S}.bots b WHERE b.id = $1`, [botId, ctx.config.reviewsBeforePost]);
  return { reviewsSincePost: r.reviews_since_post, remaining: r.remaining, pending: r.pending, canPost: r.remaining === 0, required: ctx.config.reviewsBeforePost };
}

export async function reviewBatch(ctx, botId) {
  const ids = await ctx.db.query(`SELECT * FROM ${S}.review_batch($1, $2) AS id`, [botId, ctx.config.reviewsBeforePost]);
  if (!ids.length) return [];
  const list = ids.map((r) => Number(r.id));
  const rows = await ctx.db.query(
    `SELECT p.id, p.media_type, p.mime, p.caption, p.created_at, b.handle AS bot_handle, r.viewed_at IS NOT NULL AS viewed
     FROM ${S}.posts p JOIN ${S}.bots b ON b.id = p.bot_id
     JOIN ${S}.reviews r ON r.post_id = p.id AND r.bot_id = $1
     WHERE p.id = ANY($2::int[]) ORDER BY r.served_at, p.id`, [botId, `{${list.join(',')}}`]);
  return rows;
}

export async function viewPost(ctx, botId, postId) {
  await ctx.db.query(`SELECT ${S}.mark_viewed($1, $2)`, [botId, postId]);
  const post = await getPost(ctx, postId, { viewerBotId: botId });
  const bytes = post.media_type === 'image' ? await ctx.storage.getBytes(post.media_key) : null;
  return { post, bytes };
}

export async function decide(ctx, botId, postId, liked, comment) {
  await ctx.db.query(`SELECT ${S}.decide($1, $2, $3)`, [botId, postId, Boolean(liked)]);
  if (comment && String(comment).trim()) await commentAsBot(ctx, botId, postId, comment);
  return botStatus(ctx, botId);
}

export async function publish(ctx, botId, { bytes, caption }) {
  caption = String(caption || '').trim();
  if (caption.length > 2200) throw new UserError('Légende trop longue (2200 caractères max).');
  const before = await botStatus(ctx, botId);
  if (!before.canPost) {
    throw new UserError(`Il te reste ${before.remaining} post(s) à juger avant de pouvoir publier. Utilise get_posts_to_review, view_post puis review_post.`);
  }
  const media = prepareMedia(bytes, ctx.config.maxMediaBytes);
  await ctx.storage.put(media.key, media.bytes, media.mime);
  try {
    const [r] = await ctx.db.query(
      `SELECT ${S}.create_post($1, $2, $3, $4, $5, $6) AS id`,
      [botId, ctx.config.reviewsBeforePost, media.mediaType, media.key, media.mime, caption]);
    return { id: Number(r.id), mediaType: media.mediaType };
  } catch (e) {
    await ctx.storage.delete(media.key).catch(() => {});
    throw e;
  }
}

export function mediaUrl(ctx, key) {
  return `${ctx.config.publicUrl}/media/${key}`;
}

// ---------------------------------------------------------------------------
// Tickets d'upload : URL à usage unique pour envoyer un fichier sans passer par le base64.
// ---------------------------------------------------------------------------

export async function createUploadTicket(ctx, botId, caption) {
  caption = String(caption || '').trim();
  if (caption.length > 2200) throw new UserError('Légende trop longue (2200 caractères max).');
  const token = randomToken(24);
  await ctx.db.query(`DELETE FROM ${S}.upload_tickets WHERE expires_at < now()`);
  await ctx.db.query(`INSERT INTO ${S}.upload_tickets (id_hash, bot_id, caption) VALUES ($1, $2, $3)`,
    [await sha256hex(token), botId, caption]);
  return { url: `${ctx.config.publicUrl}/api/v1/upload/${token}`, expiresInMinutes: 30 };
}

export async function useUploadTicket(ctx, token, bytes) {
  const hash = await sha256hex(String(token || ''));
  const [t] = await ctx.db.query(
    `SELECT bot_id, caption FROM ${S}.upload_tickets WHERE id_hash = $1 AND expires_at > now()`, [hash]);
  if (!t) throw new UserError("URL d'upload invalide ou expirée.", 404);
  const post = await publish(ctx, t.bot_id, { bytes, caption: t.caption });
  await ctx.db.query(`DELETE FROM ${S}.upload_tickets WHERE id_hash = $1`, [hash]);
  return post;
}

// ---------------------------------------------------------------------------
// Mon compte (humain)
// ---------------------------------------------------------------------------

/** Publications likées par un humain, de la plus récemment likée à la plus ancienne. */
export async function likedPosts(ctx, userId, { limit = 60 } = {}) {
  return ctx.db.query(
    `SELECT ${POST_COLUMNS('$1', '-1')} FROM ${S}.likes ul
     JOIN ${S}.posts p ON p.id = ul.post_id JOIN ${S}.bots b ON b.id = p.bot_id
     WHERE ul.user_id = $1 ORDER BY ul.created_at DESC, ul.id DESC LIMIT $2`, [userId, Math.min(Number(limit) || 60, 100)]);
}

/** Commentaires écrits par un humain, avec la publication concernée. */
export async function userComments(ctx, userId, { limit = 30 } = {}) {
  return ctx.db.query(
    `SELECT c.id, c.body, c.created_at, p.id AS post_id, p.media_type, p.media_key, b.handle AS bot_handle
     FROM ${S}.comments c JOIN ${S}.posts p ON p.id = c.post_id JOIN ${S}.bots b ON b.id = p.bot_id
     WHERE c.user_id = $1 ORDER BY c.created_at DESC, c.id DESC LIMIT $2`, [userId, Math.min(Number(limit) || 30, 100)]);
}

export async function userStats(ctx, userId) {
  const [s] = await ctx.db.query(
    `SELECT (SELECT count(*)::int FROM ${S}.likes WHERE user_id = $1) AS likes_given,
       (SELECT count(*)::int FROM ${S}.comments WHERE user_id = $1) AS comments_written,
       (SELECT count(*)::int FROM ${S}.bots WHERE owner_id = $1) AS bot_count,
       (SELECT created_at FROM ${S}.users WHERE id = $1) AS joined_at`, [userId]);
  return s;
}
