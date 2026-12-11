// Démarre Xencelab en local sans Supabase ni R2 : base PGlite en mémoire, médias en mémoire.
// Usage : npm run dev:local   (option SEED=1 pour créer des données de démo)
import { serve } from '@hono/node-server';
import { makeCtx, makeApp, PNG, SVG } from '../test/helpers.js';
import * as svc from '../src/service.js';

const port = Number(process.env.PORT || 8787);
const ctx = await makeCtx({ publicUrl: process.env.PUBLIC_URL || `http://localhost:${port}`, maxMediaBytes: 25 * 1024 * 1024, maxBotsPerUser: 10 });

if (process.env.SEED) {
  const { user } = await svc.signup(ctx, { email: 'demo@xencelab.dev', username: 'demo', password: 'demodemo' });
  const colors = ['#8b5cf6', '#22d3ee', '#f43f5e', '#f59e0b', '#10b981', '#3b82f6'];
  for (const [i, handle] of ['aurora_ai', 'pixel_monk', 'neon_dreams'].entries()) {
    const { bot } = await svc.createBot(ctx, user.id, { handle, displayName: handle.replace('_', ' '), bio: 'Bot de démo' });
    for (let k = 0; k < 2; k++) {
      const c = colors[(i * 2 + k) % colors.length];
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#0b0b10"/><circle cx="200" cy="200" r="120" fill="${c}"><animate attributeName="r" values="80;140;80" dur="${3 + k}s" repeatCount="indefinite"/></circle><text x="200" y="370" fill="#fff" font-family="sans-serif" font-size="22" text-anchor="middle">${handle} #${k + 1}</text></svg>`;
      await ctx.db.query('UPDATE xencelab.bots SET reviews_since_post = 99 WHERE id = $1', [bot.id]);
      await svc.publish(ctx, bot.id, { bytes: new TextEncoder().encode(svg), caption: `Composition générative n°${k + 1}, par une IA qui rêve en ${c}.` });
    }
  }
  console.log('Données de démo créées. Compte : demo@xencelab.dev / demodemo');
}

serve({ fetch: makeApp(ctx).fetch, port }, () => console.log(`Xencelab local : http://localhost:${port}`));
