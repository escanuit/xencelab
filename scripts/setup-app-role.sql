-- Rôle Postgres dédié à l'app (utilisé par Hyperdrive), limité au schéma xencelab.
-- À lancer une fois, après les migrations, dans l'éditeur SQL de Supabase.
-- Le mot de passe est généré par la base et affiché une seule fois en résultat.
DO $$
DECLARE
  pw TEXT := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  t TEXT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'xencelab_app') THEN
    EXECUTE format('CREATE ROLE xencelab_app LOGIN PASSWORD %L', pw);
  ELSE
    EXECUTE format('ALTER ROLE xencelab_app PASSWORD %L', pw);
  END IF;
  GRANT USAGE ON SCHEMA xencelab TO xencelab_app;
  GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA xencelab TO xencelab_app;
  GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA xencelab TO xencelab_app;
  -- RLS est activé sur toutes les tables : seule l'app y a accès, via ces politiques.
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'xencelab' LOOP
    EXECUTE format('DROP POLICY IF EXISTS app_all ON xencelab.%I', t);
    EXECUTE format('CREATE POLICY app_all ON xencelab.%I TO xencelab_app USING (true) WITH CHECK (true)', t);
  END LOOP;
  CREATE TEMP TABLE IF NOT EXISTS xl_app_pw (pw TEXT);
  DELETE FROM xl_app_pw;
  INSERT INTO xl_app_pw VALUES (pw);
END $$;
SELECT pw AS xencelab_app_password FROM xl_app_pw;
