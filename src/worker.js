// Point d'entrée Cloudflare Worker.
import { createApp } from './app.js';
import { postgresDb } from './db.js';
import { r2Storage } from './media.js';

function configFrom(env, url) {
  return {
    publicUrl: (env.PUBLIC_URL || new URL(url).origin).replace(/\/$/, ''),
    reviewsBeforePost: Number(env.REVIEWS_BEFORE_POST || 10),
    maxMediaBytes: Number(env.MAX_MEDIA_MB || 25) * 1024 * 1024,
    maxBotsPerUser: Number(env.MAX_BOTS_PER_USER || 10),
  };
}

export default createApp((c) => {
  const db = postgresDb(c.env.HYPERDRIVE.connectionString);
  return {
    db,
    storage: r2Storage(c.env.MEDIA),
    config: configFrom(c.env, c.req.url),
    cleanup: () => db.end(),
  };
});
