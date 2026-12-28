CREATE TABLE "solicitudes_fecha" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"artista_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"fecha" text NOT NULL,
	"lugar" text NOT NULL,
	"ciudad" text NOT NULL,
	"mensaje" text NOT NULL,
	"estado" text DEFAULT 'pendiente' NOT NULL,
	"creada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "beats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"artista_id" uuid NOT NULL,
	"medio_id" uuid,
	"titulo" text NOT NULL,
	"bpm" integer,
	"tonalidad" text,
	"genero" text,
	"ambiente" text,
	"licenciar_url" text,
	"estado" text DEFAULT 'pendiente' NOT NULL,
	"audio_url" text,
	"protegida" boolean DEFAULT false NOT NULL,
	"duracion_segundos" integer DEFAULT 0 NOT NULL,
	"picos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"publicado" boolean DEFAULT false NOT NULL,
	"derechos" jsonb,
	"creado" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fotos_prensa" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"artista_id" uuid NOT NULL,
	"medio_id" uuid,
	"archivo" text NOT NULL,
	"descripcion" text NOT NULL,
	"descargable" boolean DEFAULT false NOT NULL,
	"creado" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"artista_id" uuid NOT NULL,
	"titulo" text NOT NULL,
	"enlace" text,
	"medio_id" uuid,
	"estado" text DEFAULT 'lista' NOT NULL,
	"audio_url" text,
	"duracion_segundos" integer DEFAULT 0 NOT NULL,
	"picos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"pistas" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"derechos" jsonb,
	"creado" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "codigos_fundador" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"huella" text NOT NULL,
	"nota" text DEFAULT '' NOT NULL,
	"creado" timestamp with time zone DEFAULT now() NOT NULL,
	"vence_en" timestamp with time zone NOT NULL,
	"usado_en" timestamp with time zone,
	"usado_por" uuid,
	CONSTRAINT "codigos_fundador_huella_unique" UNIQUE("huella")
);
--> statement-breakpoint
CREATE TABLE "metricas" (
	"artista_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"objeto" text NOT NULL,
	"dia" date NOT NULL,
	"cantidad" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "metricas_artista_id_tipo_objeto_dia_pk" PRIMARY KEY("artista_id","tipo","objeto","dia")
);
--> statement-breakpoint
CREATE TABLE "medios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid,
	"proposito" text NOT NULL,
	"nombre" text NOT NULL,
	"tamano" bigint NOT NULL,
	"subida" text NOT NULL,
	"estado" text DEFAULT 'subiendo' NOT NULL,
	"opciones" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"resultado" jsonb,
	"version" integer DEFAULT 0 NOT NULL,
	"error" text,
	"intentos" integer DEFAULT 0 NOT NULL,
	"reservado_hasta" timestamp with time zone,
	"en_uso" boolean DEFAULT false NOT NULL,
	"creado" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ajustes_mensajes" (
	"usuario_id" uuid PRIMARY KEY NOT NULL,
	"recibir_solicitudes" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bloqueos" (
	"usuario_id" uuid NOT NULL,
	"bloqueado_id" uuid NOT NULL,
	"desde" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bloqueos_usuario_id_bloqueado_id_pk" PRIMARY KEY("usuario_id","bloqueado_id")
);
--> statement-breakpoint
CREATE TABLE "conversaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"iniciador_id" uuid NOT NULL,
	"receptor_id" uuid NOT NULL,
	"estado" text DEFAULT 'solicitud' NOT NULL,
	"ultimo_en" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"leyo_iniciador" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"leyo_receptor" timestamp (3) with time zone
);
--> statement-breakpoint
CREATE TABLE "mensajes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversacion_id" uuid NOT NULL,
	"autor_id" uuid NOT NULL,
	"texto" text NOT NULL,
	"fecha" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "artistas" ALTER COLUMN "foto_url" SET DEFAULT '/estudio/sin-foto.svg';--> statement-breakpoint
ALTER TABLE "canciones" ALTER COLUMN "audio_url" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "lanzamientos" ALTER COLUMN "portada_url" SET DEFAULT '/estudio/sin-portada.svg';--> statement-breakpoint
ALTER TABLE "artistas" ADD COLUMN "roles" text[] DEFAULT '{"artista"}' NOT NULL;--> statement-breakpoint
ALTER TABLE "artistas" ADD COLUMN "verificacion" text DEFAULT 'pendiente' NOT NULL;--> statement-breakpoint
ALTER TABLE "artistas" ADD COLUMN "foto_id" uuid;--> statement-breakpoint
ALTER TABLE "artistas" ADD COLUMN "recibe_fechas" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "artistas" ADD COLUMN "correo_contacto" text;--> statement-breakpoint
ALTER TABLE "artistas" ADD COLUMN "rider" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "artistas" ADD COLUMN "bpm_minimo" integer;--> statement-breakpoint
ALTER TABLE "artistas" ADD COLUMN "bpm_maximo" integer;--> statement-breakpoint
ALTER TABLE "artistas" ADD COLUMN "marca_voz_id" uuid;--> statement-breakpoint
ALTER TABLE "canciones" ADD COLUMN "medio_id" uuid;--> statement-breakpoint
ALTER TABLE "canciones" ADD COLUMN "estado" text DEFAULT 'lista' NOT NULL;--> statement-breakpoint
ALTER TABLE "canciones" ADD COLUMN "hls" jsonb;--> statement-breakpoint
ALTER TABLE "canciones" ADD COLUMN "bpm" integer;--> statement-breakpoint
ALTER TABLE "canciones" ADD COLUMN "tonalidad" text;--> statement-breakpoint
ALTER TABLE "canciones" ADD COLUMN "avisos" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "fechas_conciertos" ADD COLUMN "estado" text DEFAULT 'por-confirmar' NOT NULL;--> statement-breakpoint
ALTER TABLE "fechas_conciertos" ADD COLUMN "nota" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "lanzamientos" ADD COLUMN "portada_id" uuid;--> statement-breakpoint
ALTER TABLE "lanzamientos" ADD COLUMN "fecha_elegida" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "lanzamientos" ADD COLUMN "estado" text DEFAULT 'borrador' NOT NULL;--> statement-breakpoint
ALTER TABLE "lanzamientos" ADD COLUMN "publicar_en" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "lanzamientos" ADD COLUMN "publicado_en" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "lanzamientos" ADD COLUMN "derechos" jsonb;--> statement-breakpoint
ALTER TABLE "lanzamientos" ADD COLUMN "creado" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "reportes" ADD COLUMN "copia" jsonb;--> statement-breakpoint
ALTER TABLE "publicaciones" ADD COLUMN "foto_id" uuid;--> statement-breakpoint
ALTER TABLE "publicaciones" ADD COLUMN "audio_id" uuid;--> statement-breakpoint
ALTER TABLE "solicitudes_fecha" ADD CONSTRAINT "solicitudes_fecha_artista_id_artistas_id_fk" FOREIGN KEY ("artista_id") REFERENCES "public"."artistas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "solicitudes_fecha" ADD CONSTRAINT "solicitudes_fecha_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "beats" ADD CONSTRAINT "beats_artista_id_artistas_id_fk" FOREIGN KEY ("artista_id") REFERENCES "public"."artistas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "beats" ADD CONSTRAINT "beats_medio_id_medios_id_fk" FOREIGN KEY ("medio_id") REFERENCES "public"."medios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fotos_prensa" ADD CONSTRAINT "fotos_prensa_artista_id_artistas_id_fk" FOREIGN KEY ("artista_id") REFERENCES "public"."artistas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fotos_prensa" ADD CONSTRAINT "fotos_prensa_medio_id_medios_id_fk" FOREIGN KEY ("medio_id") REFERENCES "public"."medios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sets" ADD CONSTRAINT "sets_artista_id_artistas_id_fk" FOREIGN KEY ("artista_id") REFERENCES "public"."artistas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sets" ADD CONSTRAINT "sets_medio_id_medios_id_fk" FOREIGN KEY ("medio_id") REFERENCES "public"."medios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "codigos_fundador" ADD CONSTRAINT "codigos_fundador_usado_por_usuarios_id_fk" FOREIGN KEY ("usado_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "metricas" ADD CONSTRAINT "metricas_artista_id_artistas_id_fk" FOREIGN KEY ("artista_id") REFERENCES "public"."artistas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medios" ADD CONSTRAINT "medios_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ajustes_mensajes" ADD CONSTRAINT "ajustes_mensajes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bloqueos" ADD CONSTRAINT "bloqueos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bloqueos" ADD CONSTRAINT "bloqueos_bloqueado_id_usuarios_id_fk" FOREIGN KEY ("bloqueado_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversaciones" ADD CONSTRAINT "conversaciones_iniciador_id_usuarios_id_fk" FOREIGN KEY ("iniciador_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversaciones" ADD CONSTRAINT "conversaciones_receptor_id_usuarios_id_fk" FOREIGN KEY ("receptor_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mensajes" ADD CONSTRAINT "mensajes_conversacion_id_conversaciones_id_fk" FOREIGN KEY ("conversacion_id") REFERENCES "public"."conversaciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mensajes" ADD CONSTRAINT "mensajes_autor_id_usuarios_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "solicitudes_fecha_artista" ON "solicitudes_fecha" USING btree ("artista_id","estado");--> statement-breakpoint
CREATE INDEX "solicitudes_fecha_usuario" ON "solicitudes_fecha" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "beats_artista" ON "beats" USING btree ("artista_id");--> statement-breakpoint
CREATE INDEX "beats_catalogo" ON "beats" USING btree ("publicado","creado");--> statement-breakpoint
CREATE INDEX "fotos_prensa_artista" ON "fotos_prensa" USING btree ("artista_id");--> statement-breakpoint
CREATE INDEX "sets_artista" ON "sets" USING btree ("artista_id");--> statement-breakpoint
CREATE INDEX "codigos_fundador_usado_por" ON "codigos_fundador" USING btree ("usado_por");--> statement-breakpoint
CREATE INDEX "metricas_tipo_dia" ON "metricas" USING btree ("tipo","dia");--> statement-breakpoint
CREATE INDEX "metricas_objeto" ON "metricas" USING btree ("objeto");--> statement-breakpoint
CREATE INDEX "medios_usuario" ON "medios" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "medios_cola" ON "medios" USING btree ("estado","actualizado");--> statement-breakpoint
CREATE INDEX "bloqueos_bloqueado" ON "bloqueos" USING btree ("bloqueado_id");--> statement-breakpoint
CREATE UNIQUE INDEX "conversaciones_pareja" ON "conversaciones" USING btree (least("iniciador_id", "receptor_id"),greatest("iniciador_id", "receptor_id"));--> statement-breakpoint
CREATE INDEX "conversaciones_iniciador" ON "conversaciones" USING btree ("iniciador_id","ultimo_en");--> statement-breakpoint
CREATE INDEX "conversaciones_receptor" ON "conversaciones" USING btree ("receptor_id","ultimo_en");--> statement-breakpoint
CREATE INDEX "mensajes_conversacion" ON "mensajes" USING btree ("conversacion_id","fecha","id");--> statement-breakpoint
CREATE INDEX "mensajes_autor" ON "mensajes" USING btree ("autor_id");--> statement-breakpoint
ALTER TABLE "artistas" ADD CONSTRAINT "artistas_foto_id_medios_id_fk" FOREIGN KEY ("foto_id") REFERENCES "public"."medios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "artistas" ADD CONSTRAINT "artistas_marca_voz_id_medios_id_fk" FOREIGN KEY ("marca_voz_id") REFERENCES "public"."medios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "canciones" ADD CONSTRAINT "canciones_medio_id_medios_id_fk" FOREIGN KEY ("medio_id") REFERENCES "public"."medios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lanzamientos" ADD CONSTRAINT "lanzamientos_portada_id_medios_id_fk" FOREIGN KEY ("portada_id") REFERENCES "public"."medios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publicaciones" ADD CONSTRAINT "publicaciones_foto_id_medios_id_fk" FOREIGN KEY ("foto_id") REFERENCES "public"."medios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publicaciones" ADD CONSTRAINT "publicaciones_audio_id_medios_id_fk" FOREIGN KEY ("audio_id") REFERENCES "public"."medios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "creditos_artista" ON "creditos" USING btree ("artista_id","estado");--> statement-breakpoint
CREATE INDEX "lanzamientos_programados" ON "lanzamientos" USING btree ("estado","publicar_en");--> statement-breakpoint
-- Lo que ya existía era público: sigue siéndolo. Lo nuevo nace en borrador y sin verificar.
UPDATE "artistas" SET "verificacion" = 'verificado';--> statement-breakpoint
UPDATE "lanzamientos" SET "estado" = 'publicado', "fecha_elegida" = true, "publicado_en" = "fecha"::timestamp AT TIME ZONE 'America/Bogota';--> statement-breakpoint
UPDATE "fechas_conciertos" SET "estado" = 'confirmada';
