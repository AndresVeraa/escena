CREATE TABLE "creditos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cancion_id" uuid NOT NULL,
	"orden" integer NOT NULL,
	"tipo" text NOT NULL,
	"nombre" text NOT NULL,
	"artista_id" uuid,
	"estado" text DEFAULT 'pendiente' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "canciones_guardadas" (
	"usuario_id" uuid NOT NULL,
	"cancion_id" uuid NOT NULL,
	"desde" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "canciones_guardadas_usuario_id_cancion_id_pk" PRIMARY KEY("usuario_id","cancion_id")
);
--> statement-breakpoint
CREATE TABLE "playlists" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"descripcion" text DEFAULT '' NOT NULL,
	"publica" boolean DEFAULT false NOT NULL,
	"creada_en" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"actualizada_en" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "playlists_canciones" (
	"playlist_id" uuid NOT NULL,
	"cancion_id" uuid NOT NULL,
	"orden" integer NOT NULL,
	CONSTRAINT "playlists_canciones_playlist_id_cancion_id_pk" PRIMARY KEY("playlist_id","cancion_id")
);
--> statement-breakpoint
CREATE TABLE "reportes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid,
	"tipo" text NOT NULL,
	"objeto_id" uuid NOT NULL,
	"motivo" text NOT NULL,
	"detalle" text DEFAULT '' NOT NULL,
	"estado" text DEFAULT 'pendiente' NOT NULL,
	"fecha" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reportes_usuario_objeto" UNIQUE("usuario_id","tipo","objeto_id")
);
--> statement-breakpoint
CREATE TABLE "comentarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"publicacion_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"respuesta_a" uuid,
	"texto" text NOT NULL,
	"fecha" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notificaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"fecha" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"leida" boolean DEFAULT false NOT NULL,
	"artista_id" uuid,
	"autor_id" uuid,
	"publicacion_id" uuid,
	"comentario_id" uuid,
	"cancion_id" uuid,
	"detalle" text
);
--> statement-breakpoint
CREATE TABLE "publicaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"artista_id" uuid NOT NULL,
	"fecha" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"texto" text DEFAULT '' NOT NULL,
	"foto_url" text,
	"foto_descripcion" text,
	"cancion_id" uuid,
	"audio_titulo" text,
	"audio_url" text,
	"audio_duracion" integer,
	"exclusiva" boolean DEFAULT false NOT NULL,
	"explicita" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reacciones_comentarios" (
	"usuario_id" uuid NOT NULL,
	"comentario_id" uuid NOT NULL,
	"fecha" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reacciones_comentarios_usuario_id_comentario_id_pk" PRIMARY KEY("usuario_id","comentario_id")
);
--> statement-breakpoint
CREATE TABLE "reacciones_publicaciones" (
	"usuario_id" uuid NOT NULL,
	"publicacion_id" uuid NOT NULL,
	"fecha" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reacciones_publicaciones_usuario_id_publicacion_id_pk" PRIMARY KEY("usuario_id","publicacion_id")
);
--> statement-breakpoint
CREATE TABLE "seguidos" (
	"usuario_id" uuid NOT NULL,
	"artista_id" uuid NOT NULL,
	"desde" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "seguidos_usuario_id_artista_id_pk" PRIMARY KEY("usuario_id","artista_id")
);
--> statement-breakpoint
ALTER TABLE "artistas" ADD COLUMN "usuario_id" uuid;--> statement-breakpoint
ALTER TABLE "canciones" ADD COLUMN "sin_perdida_url" text;--> statement-breakpoint
ALTER TABLE "creditos" ADD CONSTRAINT "creditos_cancion_id_canciones_id_fk" FOREIGN KEY ("cancion_id") REFERENCES "public"."canciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "creditos" ADD CONSTRAINT "creditos_artista_id_artistas_id_fk" FOREIGN KEY ("artista_id") REFERENCES "public"."artistas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "canciones_guardadas" ADD CONSTRAINT "canciones_guardadas_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "canciones_guardadas" ADD CONSTRAINT "canciones_guardadas_cancion_id_canciones_id_fk" FOREIGN KEY ("cancion_id") REFERENCES "public"."canciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "playlists" ADD CONSTRAINT "playlists_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "playlists_canciones" ADD CONSTRAINT "playlists_canciones_playlist_id_playlists_id_fk" FOREIGN KEY ("playlist_id") REFERENCES "public"."playlists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "playlists_canciones" ADD CONSTRAINT "playlists_canciones_cancion_id_canciones_id_fk" FOREIGN KEY ("cancion_id") REFERENCES "public"."canciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reportes" ADD CONSTRAINT "reportes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comentarios" ADD CONSTRAINT "comentarios_publicacion_id_publicaciones_id_fk" FOREIGN KEY ("publicacion_id") REFERENCES "public"."publicaciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comentarios" ADD CONSTRAINT "comentarios_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comentarios" ADD CONSTRAINT "comentarios_respuesta_a_comentarios_id_fk" FOREIGN KEY ("respuesta_a") REFERENCES "public"."comentarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_artista_id_artistas_id_fk" FOREIGN KEY ("artista_id") REFERENCES "public"."artistas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_autor_id_usuarios_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_publicacion_id_publicaciones_id_fk" FOREIGN KEY ("publicacion_id") REFERENCES "public"."publicaciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_comentario_id_comentarios_id_fk" FOREIGN KEY ("comentario_id") REFERENCES "public"."comentarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_cancion_id_canciones_id_fk" FOREIGN KEY ("cancion_id") REFERENCES "public"."canciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publicaciones" ADD CONSTRAINT "publicaciones_artista_id_artistas_id_fk" FOREIGN KEY ("artista_id") REFERENCES "public"."artistas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publicaciones" ADD CONSTRAINT "publicaciones_cancion_id_canciones_id_fk" FOREIGN KEY ("cancion_id") REFERENCES "public"."canciones"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reacciones_comentarios" ADD CONSTRAINT "reacciones_comentarios_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reacciones_comentarios" ADD CONSTRAINT "reacciones_comentarios_comentario_id_comentarios_id_fk" FOREIGN KEY ("comentario_id") REFERENCES "public"."comentarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reacciones_publicaciones" ADD CONSTRAINT "reacciones_publicaciones_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reacciones_publicaciones" ADD CONSTRAINT "reacciones_publicaciones_publicacion_id_publicaciones_id_fk" FOREIGN KEY ("publicacion_id") REFERENCES "public"."publicaciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seguidos" ADD CONSTRAINT "seguidos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seguidos" ADD CONSTRAINT "seguidos_artista_id_artistas_id_fk" FOREIGN KEY ("artista_id") REFERENCES "public"."artistas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "creditos_cancion" ON "creditos" USING btree ("cancion_id");--> statement-breakpoint
CREATE INDEX "playlists_usuario" ON "playlists" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "reportes_pendientes" ON "reportes" USING btree ("estado","fecha");--> statement-breakpoint
CREATE INDEX "comentarios_publicacion" ON "comentarios" USING btree ("publicacion_id","fecha","id");--> statement-breakpoint
CREATE INDEX "comentarios_respuesta" ON "comentarios" USING btree ("respuesta_a");--> statement-breakpoint
CREATE INDEX "comentarios_usuario" ON "comentarios" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "notificaciones_usuario" ON "notificaciones" USING btree ("usuario_id","fecha","id");--> statement-breakpoint
CREATE INDEX "publicaciones_artista_fecha" ON "publicaciones" USING btree ("artista_id","fecha","id");--> statement-breakpoint
CREATE INDEX "reacciones_comentario" ON "reacciones_comentarios" USING btree ("comentario_id");--> statement-breakpoint
CREATE INDEX "reacciones_publicacion" ON "reacciones_publicaciones" USING btree ("publicacion_id");--> statement-breakpoint
CREATE INDEX "seguidos_artista" ON "seguidos" USING btree ("artista_id");--> statement-breakpoint
ALTER TABLE "artistas" ADD CONSTRAINT "artistas_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "artistas" ADD CONSTRAINT "artistas_usuario_id_unique" UNIQUE("usuario_id");