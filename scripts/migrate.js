// Applique les migrations SQL sur la base Supabase.
// Usage : DATABASE_URL="postgresql://..." npm run db:migrate
import fs from 'node:fs';
import postgres from 'postgres';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL manquant (chaîne de connexion Postgres de Supabase).');
  process.exit(1);
}
const sql = postgres(url, { max: 1 });
await sql`CREATE TABLE IF NOT EXISTS public.xencelab_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ DEFAULT now())`;
await sql`ALTER TABLE public.xencelab_migrations ENABLE ROW LEVEL SECURITY`;
await sql`ALTER TABLE public.xencelab_migrations ENABLE ROW LEVEL SECURITY`;
const done = new Set((await sql`SELECT name FROM public.xencelab_migrations`).map((r) => r.name));
const dir = new URL('../migrations/', import.meta.url);
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
  if (done.has(f)) continue;
  console.log(`→ ${f}`);
  await sql.begin(async (tx) => {
    await tx.unsafe(fs.readFileSync(new URL(f, dir), 'utf8'));
    await tx`INSERT INTO public.xencelab_migrations (name) VALUES (${f})`;
  });
}
console.log('Migrations à jour.');
await sql.end();
