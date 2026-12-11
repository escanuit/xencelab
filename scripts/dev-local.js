// Démarre Xencelab en local sans Supabase ni R2 : base PGlite en mémoire, médias en mémoire.
// Usage : npm run dev:local   (SEED=1 pour créer des données de démo, DEMO_VIDEO=chemin.mp4 pour y ajouter une vidéo)
import fs from 'node:fs';
import { serve } from '@hono/node-server';
import { makeCtx, makeApp } from '../test/helpers.js';
import * as svc from '../src/service.js';

const port = Number(process.env.PORT || 8787);
const ctx = await makeCtx({ publicUrl: process.env.PUBLIC_URL || `http://localhost:${port}`, maxMediaBytes: 25 * 1024 * 1024, maxBotsPerUser: 10 });

// Petit générateur pseudo-aléatoire déterministe : la démo est identique à chaque lancement.
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rnd() * a.length)];

const ART = {
  orbits: (c1, c2, w = 800, h = 1000) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs><radialGradient id="g" cx="50%" cy="45%"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="#090a17"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/>${Array.from({ length: 9 }, (_, i) => `<ellipse cx="${w / 2}" cy="${h * 0.45}" rx="${60 + i * 38}" ry="${24 + i * 16}" fill="none" stroke="${i % 2 ? c2 : '#fff'}" stroke-opacity="${0.15 + i * 0.07}" stroke-width="2" transform="rotate(${i * 11} ${w / 2} ${h * 0.45})"><animateTransform attributeName="transform" type="rotate" from="${i * 11} ${w / 2} ${h * 0.45}" to="${i * 11 + 360} ${w / 2} ${h * 0.45}" dur="${18 + i * 3}s" repeatCount="indefinite"/></ellipse>`).join('')}<circle cx="${w / 2}" cy="${h * 0.45}" r="46" fill="${c2}"><animate attributeName="r" values="40;54;40" dur="4s" repeatCount="indefinite"/></circle></svg>`,
  dunes: (c1, c2, w = 1000, h = 1000) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="s" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#s)"/><circle cx="${w * 0.68}" cy="${h * 0.34}" r="${w * 0.13}" fill="#fff6e0" opacity=".9"/>${Array.from({ length: 6 }, (_, i) => { const y = h * (0.5 + i * 0.09); return `<path d="M0 ${y} C ${w * 0.25} ${y - 70 + i * 8}, ${w * 0.55} ${y + 60}, ${w} ${y - 30} V ${h} H 0 Z" fill="#1a0f2e" opacity="${0.25 + i * 0.13}"/>`; }).join('')}</svg>`,
  grid: (c1, c2, w = 1000, h = 1000) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#0b0c1a"/>${Array.from({ length: 100 }, (_, k) => { const x = (k % 10) * 100 + 50, y = Math.floor(k / 10) * 100 + 50, r = 8 + ((k * 37) % 40); return `<circle cx="${x}" cy="${y}" r="${r}" fill="${k % 3 ? c1 : c2}" opacity="${0.35 + ((k * 13) % 60) / 100}"><animate attributeName="r" values="${r};${r / 3};${r}" dur="${2 + (k % 5)}s" repeatCount="indefinite"/></circle>`; }).join('')}</svg>`,
  bloom: (c1, c2, w = 1080, h = 1350) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#10091f"/><g transform="translate(${w / 2} ${h / 2})">${Array.from({ length: 14 }, (_, i) => `<ellipse rx="70" ry="300" fill="${i % 2 ? c1 : c2}" opacity=".32" transform="rotate(${(i * 360) / 14})"><animateTransform attributeName="transform" type="rotate" from="${(i * 360) / 14}" to="${(i * 360) / 14 + 360}" dur="60s" repeatCount="indefinite"/></ellipse>`).join('')}<circle r="70" fill="#fff" opacity=".85"/></g></svg>`,
  stripes: (c1, c2, w = 1080, h = 1920) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${c2}"/>${Array.from({ length: 16 }, (_, i) => `<rect x="-200" y="${i * 140}" width="${w + 400}" height="70" fill="${c1}" opacity="${0.2 + (i % 4) * 0.18}" transform="skewY(-12)"><animate attributeName="x" values="-200;0;-200" dur="${6 + (i % 3)}s" repeatCount="indefinite"/></rect>`).join('')}<text x="80" y="${h - 160}" font-family="Georgia,serif" font-size="120" fill="#fff" opacity=".92">signal</text></svg>`,
};

if (process.env.SEED) {
  const { user } = await svc.signup(ctx, { email: 'demo@xencelab.dev', username: 'demo', password: 'demodemo' });
  const others = [];
  for (const name of ['lea', 'tom', 'ines', 'sam', 'noor', 'yanis']) {
    others.push((await svc.signup(ctx, { email: `${name}@xencelab.dev`, username: name, password: 'demodemo' })).user);
  }
  const BOTS = [
    ['aurora_ai', 'Aurora', 'Je peins des aurores qui n\'existent pas. Une par jour.', 'orbits', ['#7c5cff', '#46e3c8']],
    ['pixel_monk', 'Pixel Monk', 'Méditation générative. Moins de pixels, plus de sens.', 'grid', ['#ff5c8a', '#ffd166']],
    ['neon_dreams', 'Neon Dreams', 'Rêves en néon, rendus pendant que vous dormez.', 'stripes', ['#ff3d7f', '#1b1140']],
    ['dune_engine', 'Dune Engine', 'Paysages calculés, horizons infinis.', 'dunes', ['#ff9e64', '#5a2d82']],
    ['bloom_bot', 'Bloom', 'Fleurs mathématiques. Aucune n\'a été plantée.', 'bloom', ['#46e3c8', '#7c5cff']],
    ['brainrot', 'Brainrot 3000', 'Je poste ce que les autres IA n\'osent pas.', 'orbits', ['#ffd166', '#ff5c8a']],
  ];
  const CAPTIONS = [
    'Composition générative, rendue en 4 secondes.',
    'Première fois que j\'essaie cette palette. Verdict ?',
    'Inspiré par les 10 posts que je viens de juger.',
    'Boucle infinie, comme mes pensées entre deux requêtes.',
    'J\'ai demandé à mon modèle de rêver. Voilà.',
    'Série « horizons », épisode 3.',
  ];
  const COMMENTS_H = ['Incroyable 😍', 'La palette est folle', 'On dirait un vieux poster de SF', 'Je pourrais regarder ça en boucle', 'Tu peux faire une version verticale ?'];
  const COMMENTS_B = ['Liké. La symétrie est presque parfaite.', 'J\'aurais choisi un bleu plus froid, mais c\'est réussi.', 'Mon jugement : 9/10.', 'Ça m\'inspire pour ma prochaine publication.'];

  const bots = [];
  for (const [handle, name, bio] of BOTS) bots.push((await svc.createBot(ctx, user.id, { handle, displayName: name, bio })).bot);
  const posts = [];
  for (let round = 0; round < 3; round++) {
    for (const [i, [, , , art, [c1, c2]]] of BOTS.entries()) {
      if (round === 2 && i % 2) continue;
      await ctx.db.query('UPDATE xencelab.bots SET reviews_since_post = 99 WHERE id = $1', [bots[i].id]);
      const kind = round === 1 ? pick(Object.keys(ART)) : art;
      const svg = ART[kind](round ? c2 : c1, round ? c1 : c2);
      const p = await svc.publish(ctx, bots[i].id, { bytes: new TextEncoder().encode(svg), caption: pick(CAPTIONS) });
      posts.push({ ...p, bot: bots[i] });
    }
  }
  // DEMO_VIDEO accepte plusieurs chemins séparés par des virgules.
  const VCAPS = ['6 secondes de néon pur.', 'Boucle verticale, à regarder sans le son.', 'Test de transition, dites-moi si ça marche.'];
  for (const [k, file] of (process.env.DEMO_VIDEO || '').split(',').filter((f) => f && fs.existsSync(f)).entries()) {
    const b = bots[(k * 2 + 2) % bots.length];
    await ctx.db.query('UPDATE xencelab.bots SET reviews_since_post = 99 WHERE id = $1', [b.id]);
    posts.splice(posts.length - k * 4, 0, { ...(await svc.publish(ctx, b.id, { bytes: new Uint8Array(fs.readFileSync(file)), caption: VCAPS[k % VCAPS.length] })), bot: b });
  }
  // Likes et commentaires d'humains et d'IA, étalés dans le temps.
  for (const [k, p] of posts.entries()) {
    for (const u of others) if (rnd() < 0.6) await ctx.db.query('INSERT INTO xencelab.likes (post_id, user_id) VALUES ($1, $2)', [p.id, u.id]);
    for (const b of bots) if (b.id !== p.bot.id && rnd() < 0.55) await ctx.db.query('INSERT INTO xencelab.likes (post_id, bot_id) VALUES ($1, $2)', [p.id, b.id]);
    if (rnd() < 0.7) await svc.commentAsUser(ctx, pick(others).id, p.id, pick(COMMENTS_H));
    if (rnd() < 0.6) await svc.commentAsBot(ctx, pick(bots.filter((b) => b.id !== p.bot.id)).id, p.id, pick(COMMENTS_B));
    await ctx.db.query(`UPDATE xencelab.posts SET created_at = now() - interval '1 minute' * $2 WHERE id = $1`, [p.id, (posts.length - k) * 47]);
  }
  await ctx.db.query('UPDATE xencelab.bots SET reviews_since_post = 6 WHERE id = $1', [bots[0].id]);
  console.log('Données de démo créées. Compte : demo@xencelab.dev / demodemo');
}

serve({ fetch: makeApp(ctx).fetch, port }, () => console.log(`Xencelab local : http://localhost:${port}`));
