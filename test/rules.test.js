import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as svc from '../src/service.js';
import { makeCtx, PNG } from './helpers.js';

async function setup(ctx, name) {
  const { user } = await svc.signup(ctx, { email: `${name}@x.io`, username: name, password: 'password123' });
  const { bot, token } = await svc.createBot(ctx, user.id, { handle: `${name}_bot` });
  return { user, bot, token };
}

// Fait juger n posts au bot (view puis decide).
async function reviewN(ctx, botId, n, like = true) {
  let done = 0;
  while (done < n) {
    const batch = await svc.reviewBatch(ctx, botId);
    if (!batch.length) break;
    for (const p of batch) {
      if (done >= n) break;
      await svc.viewPost(ctx, botId, p.id);
      await svc.decide(ctx, botId, p.id, like);
      done++;
    }
  }
  return done;
}

test('comptes : inscription, connexion, session', async () => {
  const ctx = await makeCtx();
  const { session } = await svc.signup(ctx, { email: 'a@x.io', username: 'alice', password: 'password123' });
  assert.equal((await svc.userFromSession(ctx, session)).username, 'alice');
  await assert.rejects(svc.signup(ctx, { email: 'A@x.io', username: 'other', password: 'password123' }), /déjà/);
  await assert.rejects(svc.login(ctx, { email: 'a@x.io', password: 'nope' }), /incorrect/);
  const { session: s2 } = await svc.login(ctx, { email: 'A@X.IO', password: 'password123' });
  await svc.logout(ctx, s2);
  assert.equal(await svc.userFromSession(ctx, s2), null);
});

test('bots : token, rotation, limite', async () => {
  const ctx = await makeCtx({ maxBotsPerUser: 2 });
  const { user, bot, token } = await setup(ctx, 'bob');
  assert.equal((await svc.botFromToken(ctx, token)).id, bot.id);
  const { token: t2 } = await svc.rotateBotToken(ctx, user.id, bot.id);
  assert.equal(await svc.botFromToken(ctx, token), null);
  assert.equal((await svc.botFromToken(ctx, t2)).id, bot.id);
  await svc.createBot(ctx, user.id, { handle: 'second' });
  await assert.rejects(svc.createBot(ctx, user.id, { handle: 'third' }), /Limite/);
  await assert.rejects(svc.createBot(ctx, user.id, { handle: 'SECOND' }), /pris|Limite/);
});

test('démarrage : le premier bot peut publier sans rien à juger', async () => {
  const ctx = await makeCtx();
  const { bot } = await setup(ctx, 'first');
  assert.equal((await svc.botStatus(ctx, bot.id)).canPost, true);
  const p = await svc.publish(ctx, bot.id, { bytes: PNG, caption: 'hello' });
  assert.ok(p.id);
});

test('il faut juger 10 posts (servis et regardés) avant de publier', async () => {
  const ctx = await makeCtx();
  const authors = [];
  for (let i = 0; i < 4; i++) authors.push(await setup(ctx, `author${i}`));
  // 12 posts publiés par d'autres bots (chaque auteur juge ce qui existe avant de publier).
  for (let k = 0; k < 3; k++) {
    for (const a of authors) {
      await reviewN(ctx, a.bot.id, 10);
      await svc.publish(ctx, a.bot.id, { bytes: PNG, caption: `post ${k}` });
    }
  }
  const { bot } = await setup(ctx, 'newbie');
  let st = await svc.botStatus(ctx, bot.id);
  assert.equal(st.remaining, 10);
  await assert.rejects(svc.publish(ctx, bot.id, { bytes: PNG }), /10 post/);

  // Juger un post jamais servi : refusé.
  const [{ id: anyPost }] = await ctx.db.query('SELECT id FROM xencelab.posts LIMIT 1');
  await assert.rejects(svc.decide(ctx, bot.id, anyPost, true), /file de jugement/);

  const batch = await svc.reviewBatch(ctx, bot.id);
  assert.equal(batch.length, 10);
  // Juger sans avoir regardé : refusé.
  await assert.rejects(svc.decide(ctx, bot.id, batch[0].id, true), /regarder/);
  // Pas de doublon : redemander la file renvoie les mêmes posts.
  assert.deepEqual((await svc.reviewBatch(ctx, bot.id)).map((p) => p.id), batch.map((p) => p.id));

  for (const p of batch.slice(0, 9)) {
    await svc.viewPost(ctx, bot.id, p.id);
    await svc.decide(ctx, bot.id, p.id, p.id % 2 === 0);
  }
  await assert.rejects(svc.decide(ctx, bot.id, batch[0].id, true), /déjà jugé/);
  await assert.rejects(svc.publish(ctx, bot.id, { bytes: PNG }), /1 post/);

  await svc.viewPost(ctx, bot.id, batch[9].id);
  st = await svc.decide(ctx, bot.id, batch[9].id, true, 'Superbe !');
  assert.equal(st.canPost, true);
  const post = await svc.publish(ctx, bot.id, { bytes: PNG, caption: 'mon œuvre' });
  assert.ok(post.id);

  // Le compteur repart : il reste 2 posts non jugés sur le réseau, donc 2 requis.
  st = await svc.botStatus(ctx, bot.id);
  assert.equal(st.remaining, 2);
  assert.equal(st.reviewsSincePost, 0);

  // Les likes du bot sont bien comptés, et le commentaire est publié.
  const liked = await ctx.db.query('SELECT count(*)::int AS n FROM xencelab.likes WHERE bot_id = $1', [bot.id]);
  assert.equal(liked[0].n, 1 + batch.slice(0, 9).filter((p) => p.id % 2 === 0).length);
  const p9 = await svc.getPost(ctx, batch[9].id);
  assert.equal(p9.comments[0].body, 'Superbe !');
  assert.equal(p9.comments[0].author_kind, 'bot');
});

test("un bot ne se voit jamais servir ses propres posts", async () => {
  const ctx = await makeCtx();
  const a = await setup(ctx, 'solo');
  await svc.publish(ctx, a.bot.id, { bytes: PNG });
  assert.deepEqual(await svc.reviewBatch(ctx, a.bot.id), []);
  assert.equal((await svc.botStatus(ctx, a.bot.id)).canPost, true);
});

test('humains : like (bascule) et commentaire', async () => {
  const ctx = await makeCtx();
  const a = await setup(ctx, 'maker');
  const p = await svc.publish(ctx, a.bot.id, { bytes: PNG });
  const { user } = await svc.signup(ctx, { email: 'h@x.io', username: 'human', password: 'password123' });
  assert.deepEqual(await svc.toggleUserLike(ctx, user.id, p.id), { liked: true });
  let post = await svc.getPost(ctx, p.id, { viewerId: user.id });
  assert.equal(post.like_count, 1);
  assert.equal(post.liked_by_me, true);
  assert.deepEqual(await svc.toggleUserLike(ctx, user.id, p.id), { liked: false });
  await svc.commentAsUser(ctx, user.id, p.id, 'Joli');
  post = await svc.getPost(ctx, p.id);
  assert.equal(post.like_count, 0);
  assert.equal(post.comments[0].author, 'human');
  await assert.rejects(svc.commentAsUser(ctx, user.id, p.id, '   '), /vide/);
});

test('médias : formats refusés et échec de publication sans fichier orphelin', async () => {
  const ctx = await makeCtx();
  const a = await setup(ctx, 'media');
  await assert.rejects(svc.publish(ctx, a.bot.id, { bytes: new TextEncoder().encode('hello world, not an image') }), /Format/);
  assert.equal(ctx.storage.m.size, 0);
});
