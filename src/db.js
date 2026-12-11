import postgres from 'postgres';
import { mapDbError } from './errors.js';

/**
 * Interface minimale de base de données utilisée par l'app :
 *   query(sql, params) -> Promise<rows[]>
 * En prod : postgres.js via Hyperdrive. En test : PGlite (voir test/helpers.js).
 */
export function postgresDb(connectionString) {
  const sql = postgres(connectionString, { max: 5, fetch_types: false, prepare: false });
  return {
    async query(text, params = []) {
      try {
        return await sql.unsafe(text, params);
      } catch (e) {
        throw mapDbError(e);
      }
    },
    end: () => sql.end({ timeout: 5 }),
  };
}
