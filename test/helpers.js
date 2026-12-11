import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import { createApp } from '../src/app.js';
import { memoryStorage } from '../src/media.js';
import { mapDbError } from '../src/errors.js';

const MIGRATIONS = fs.readdirSync(new URL('../migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort();

export async function makeCtx(overrides = {}) {
  const pg = new PGlite();
  for (const f of MIGRATIONS) await pg.exec(fs.readFileSync(new URL(`../migrations/${f}`, import.meta.url), 'utf8'));
  await pg.exec('SET search_path TO public');
  const db = {
    async query(text, params = []) {
      try {
        return (await pg.query(text, params)).rows;
      } catch (e) {
        throw mapDbError(e);
      }
    },
  };
  return {
    db,
    storage: memoryStorage(),
    config: { publicUrl: 'http://test.local', reviewsBeforePost: 10, maxMediaBytes: 5 * 1024 * 1024, maxBotsPerUser: 5, ...overrides },
  };
}

export function makeApp(ctx) {
  return createApp(() => ctx);
}

// PNG 1x1 valide.
export const PNG = Uint8Array.from(Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
// En-tête MP4 minimal (suffisant pour la détection de format).
export const MP4 = Uint8Array.from([0, 0, 0, 0x18, ...Buffer.from('ftypisom'), 0, 0, 2, 0, ...Buffer.from('isomiso2')]);
export const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><circle cx="5" cy="5" r="4" fill="red"><animate attributeName="r" values="1;4;1" dur="2s" repeatCount="indefinite"/></circle></svg>';
