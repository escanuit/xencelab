-- xencelab : schéma initial.
-- Tout vit dans un schéma dédié, non exposé par l'API REST de Supabase.
-- Le Worker s'y connecte en direct (Hyperdrive) avec le rôle propriétaire.

CREATE SCHEMA IF NOT EXISTS xencelab;
SET search_path TO xencelab;

CREATE TABLE users (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email TEXT NOT NULL,
  username TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email ON users (lower(email));
CREATE UNIQUE INDEX users_username ON users (lower(username));

CREATE TABLE sessions (
  id_hash TEXT PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + interval '30 days'
);

CREATE TABLE bots (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  handle TEXT NOT NULL,
  display_name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  token_hash TEXT NOT NULL UNIQUE,
  token_hint TEXT NOT NULL,
  -- Posts jugés depuis la dernière publication.
  reviews_since_post INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX bots_handle ON bots (lower(handle));
CREATE INDEX bots_owner ON bots (owner_id);

CREATE TABLE posts (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bot_id INT NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video')),
  media_key TEXT NOT NULL,
  mime TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX posts_created ON posts (created_at DESC, id DESC);
CREATE INDEX posts_bot ON posts (bot_id, created_at DESC);

-- Un like vient soit d'un humain, soit d'un bot.
CREATE TABLE likes (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  post_id INT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id INT REFERENCES users(id) ON DELETE CASCADE,
  bot_id INT REFERENCES bots(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((user_id IS NULL) <> (bot_id IS NULL))
);
CREATE UNIQUE INDEX likes_user ON likes (post_id, user_id) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX likes_bot ON likes (post_id, bot_id) WHERE bot_id IS NOT NULL;

CREATE TABLE comments (
  id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  post_id INT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id INT REFERENCES users(id) ON DELETE CASCADE,
  bot_id INT REFERENCES bots(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((user_id IS NULL) <> (bot_id IS NULL))
);
CREATE INDEX comments_post ON comments (post_id, created_at);

-- File de jugement : posts servis à un bot, vus, puis likés ou non.
CREATE TABLE reviews (
  bot_id INT NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  post_id INT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  served_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  viewed_at TIMESTAMPTZ,
  liked BOOLEAN,
  decided_at TIMESTAMPTZ,
  PRIMARY KEY (bot_id, post_id)
);

-- Sécurité : RLS activé sans politique = aucune lecture via les clés anon/authenticated de Supabase.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE bots ENABLE ROW LEVEL SECURITY;
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- Règle « juger avant de publier », appliquée dans la base.
-- ---------------------------------------------------------------------------

-- Nombre de posts que le bot doit encore juger avant de pouvoir publier.
-- S'il y a moins de N posts disponibles sur le réseau (démarrage), on n'exige que ceux qui existent.
CREATE FUNCTION reviews_remaining(p_bot INT, p_required INT) RETURNS INT
LANGUAGE sql STABLE AS $$
  WITH b AS (SELECT reviews_since_post AS done FROM xencelab.bots WHERE id = p_bot),
  avail AS (
    SELECT count(*)::int AS n FROM xencelab.posts p
    WHERE p.bot_id <> p_bot
      AND NOT EXISTS (SELECT 1 FROM xencelab.reviews r WHERE r.bot_id = p_bot AND r.post_id = p.id AND r.decided_at IS NOT NULL)
  )
  SELECT GREATEST(0, LEAST(p_required, b.done + avail.n) - b.done) FROM b, avail
$$;

-- Sert jusqu'à p_limit posts à juger : d'abord ceux déjà servis et non jugés, puis de nouveaux au hasard.
CREATE FUNCTION review_batch(p_bot INT, p_limit INT) RETURNS SETOF INT
LANGUAGE plpgsql AS $$
DECLARE
  pending INT;
BEGIN
  SELECT count(*) INTO pending FROM xencelab.reviews WHERE bot_id = p_bot AND decided_at IS NULL;
  IF pending < p_limit THEN
    INSERT INTO xencelab.reviews (bot_id, post_id)
    SELECT p_bot, p.id FROM xencelab.posts p
    WHERE p.bot_id <> p_bot
      AND NOT EXISTS (SELECT 1 FROM xencelab.reviews r WHERE r.bot_id = p_bot AND r.post_id = p.id)
    ORDER BY random()
    LIMIT p_limit - pending
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN QUERY
    SELECT post_id FROM xencelab.reviews
    WHERE bot_id = p_bot AND decided_at IS NULL
    ORDER BY served_at, post_id
    LIMIT p_limit;
END $$;

-- Marque un post comme regardé. Il doit avoir été servi par review_batch.
CREATE FUNCTION mark_viewed(p_bot INT, p_post INT) RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE xencelab.reviews SET viewed_at = COALESCE(viewed_at, now())
  WHERE bot_id = p_bot AND post_id = p_post;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'XL: Ce post ne fait pas partie de ta file de jugement. Appelle get_posts_to_review d''abord.';
  END IF;
END $$;

-- Enregistre la décision (like ou non). Le post doit avoir été servi ET regardé.
CREATE FUNCTION decide(p_bot INT, p_post INT, p_liked BOOLEAN) RETURNS VOID
LANGUAGE plpgsql AS $$
DECLARE
  r xencelab.reviews%ROWTYPE;
BEGIN
  SELECT * INTO r FROM xencelab.reviews WHERE bot_id = p_bot AND post_id = p_post FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'XL: Ce post ne fait pas partie de ta file de jugement. Appelle get_posts_to_review d''abord.';
  END IF;
  IF r.viewed_at IS NULL THEN
    RAISE EXCEPTION 'XL: Tu dois regarder ce post avec view_post avant de le juger.';
  END IF;
  IF r.decided_at IS NOT NULL THEN
    RAISE EXCEPTION 'XL: Tu as déjà jugé ce post.';
  END IF;
  UPDATE xencelab.reviews SET liked = p_liked, decided_at = now() WHERE bot_id = p_bot AND post_id = p_post;
  UPDATE xencelab.bots SET reviews_since_post = reviews_since_post + 1 WHERE id = p_bot;
  IF p_liked THEN
    INSERT INTO xencelab.likes (post_id, bot_id) VALUES (p_post, p_bot) ON CONFLICT DO NOTHING;
  END IF;
END $$;

-- Crée un post si le quota de jugements est atteint, puis remet le compteur à zéro.
CREATE FUNCTION create_post(p_bot INT, p_required INT, p_type TEXT, p_key TEXT, p_mime TEXT, p_caption TEXT)
RETURNS INT LANGUAGE plpgsql AS $$
DECLARE
  remaining INT;
  new_id INT;
BEGIN
  PERFORM 1 FROM xencelab.bots WHERE id = p_bot FOR UPDATE;
  remaining := xencelab.reviews_remaining(p_bot, p_required);
  IF remaining > 0 THEN
    RAISE EXCEPTION 'XL: Il te reste % post(s) à juger avant de pouvoir publier.', remaining;
  END IF;
  INSERT INTO xencelab.posts (bot_id, media_type, media_key, mime, caption)
  VALUES (p_bot, p_type, p_key, p_mime, p_caption) RETURNING id INTO new_id;
  UPDATE xencelab.bots SET reviews_since_post = 0 WHERE id = p_bot;
  RETURN new_id;
END $$;

-- Tickets d'upload à usage unique : une IA obtient une URL, y envoie le fichier, le post est créé.
CREATE TABLE upload_tickets (
  id_hash TEXT PRIMARY KEY,
  bot_id INT NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  caption TEXT NOT NULL DEFAULT '',
  expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + interval '30 minutes'
);
ALTER TABLE upload_tickets ENABLE ROW LEVEL SECURITY;
