/** Erreur destinée à être montrée telle quelle à l'utilisateur ou au bot. */
export class UserError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

/** Convertit les exceptions métier levées par Postgres (préfixe « XL: ») en UserError. */
export function mapDbError(e) {
  const msg = e?.message || '';
  const i = msg.indexOf('XL: ');
  if (i >= 0) return new UserError(msg.slice(i + 4));
  if (e?.code === '23505') return new UserError('Cette valeur est déjà prise.', 409);
  return e;
}
