-- Búsqueda tolerante a tildes y errores de escritura.
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS unaccent;--> statement-breakpoint
-- unaccent() depende de un diccionario y Postgres no la deja usar en índices. Aquí el
-- diccionario queda fijo, así que el resultado es siempre el mismo.
CREATE OR REPLACE FUNCTION normalizar(texto text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  AS $$ SELECT lower(public.unaccent('public.unaccent'::regdictionary, texto)) $$;--> statement-breakpoint
CREATE INDEX "artistas_nombre_busqueda" ON "artistas" USING gin (normalizar("nombre") gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "canciones_titulo_busqueda" ON "canciones" USING gin (normalizar("titulo") gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "playlists_nombre_busqueda" ON "playlists" USING gin (normalizar("nombre") gin_trgm_ops) WHERE "publica";
