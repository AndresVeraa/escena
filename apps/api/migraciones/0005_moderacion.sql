CREATE TABLE "dos_pasos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"clave" text NOT NULL,
	"codigos_respaldo" text NOT NULL,
	"confirmado" boolean DEFAULT false NOT NULL,
	"fallos" integer DEFAULT 0 NOT NULL,
	"bloqueado_hasta" timestamp with time zone,
	CONSTRAINT "dos_pasos_usuario_id_unique" UNIQUE("usuario_id")
);
--> statement-breakpoint
CREATE TABLE "acciones_moderacion" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"fecha" timestamp with time zone DEFAULT now() NOT NULL,
	"moderador_id" uuid NOT NULL,
	"moderador" text NOT NULL,
	"accion" text NOT NULL,
	"caso_id" uuid,
	"caso_numero" integer,
	"detalle" text DEFAULT '' NOT NULL,
	"nota" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "casos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"numero" serial NOT NULL,
	"clave" text NOT NULL,
	"tipo" text NOT NULL,
	"objeto_id" uuid NOT NULL,
	"autor_id" uuid,
	"autor_nombre" text,
	"titulo" text DEFAULT '' NOT NULL,
	"texto" text DEFAULT '' NOT NULL,
	"archivos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"medios" uuid[] DEFAULT '{}' NOT NULL,
	"urgente" boolean DEFAULT false NOT NULL,
	"oculto_preventivo" boolean DEFAULT false NOT NULL,
	"conservar" boolean DEFAULT false NOT NULL,
	"estado" text DEFAULT 'abierto' NOT NULL,
	"descartado" boolean DEFAULT false NOT NULL,
	"abierto_en" timestamp with time zone DEFAULT now() NOT NULL,
	"cerrado_en" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "medidas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"caso_id" uuid,
	"usuario_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"motivo" text NOT NULL,
	"explicacion" text NOT NULL,
	"sobre" text NOT NULL,
	"objeto_tipo" text NOT NULL,
	"objeto_id" uuid NOT NULL,
	"oculto" boolean NOT NULL,
	"hasta" timestamp with time zone,
	"estado" text DEFAULT 'vigente' NOT NULL,
	"fecha" timestamp with time zone DEFAULT now() NOT NULL,
	"moderador_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"apelar_hasta" timestamp with time zone NOT NULL,
	"apelacion" text,
	"apelada_en" timestamp with time zone,
	"respuesta" text,
	"respondida_en" timestamp with time zone,
	CONSTRAINT "medidas_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "reportes" DROP CONSTRAINT "reportes_usuario_objeto";--> statement-breakpoint
ALTER TABLE "beats" ADD COLUMN "oculto" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "artistas" ADD COLUMN "oculto" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "artistas" ADD COLUMN "suspendido" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "artistas" ADD COLUMN "publico" boolean GENERATED ALWAYS AS (verificacion = 'verificado' and not oculto and not suspendido) STORED NOT NULL;--> statement-breakpoint
ALTER TABLE "canciones" ADD COLUMN "explicito_fijo" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "canciones" ADD COLUMN "oculta" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "sets" ADD COLUMN "oculto" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "playlists" ADD COLUMN "oculta" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "suspendida" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "suspendida_hasta" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "medios" ADD COLUMN "retenido" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "reportes" ADD COLUMN "caso_id" uuid;--> statement-breakpoint
ALTER TABLE "comentarios" ADD COLUMN "oculto" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "publicaciones" ADD COLUMN "oculta" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "dos_pasos" ADD CONSTRAINT "dos_pasos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medidas" ADD CONSTRAINT "medidas_caso_id_casos_id_fk" FOREIGN KEY ("caso_id") REFERENCES "public"."casos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medidas" ADD CONSTRAINT "medidas_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "acciones_caso" ON "acciones_moderacion" USING btree ("caso_id");--> statement-breakpoint
CREATE INDEX "acciones_moderador" ON "acciones_moderacion" USING btree ("moderador_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "casos_abiertos" ON "casos" USING btree ("clave") WHERE estado = 'abierto';--> statement-breakpoint
CREATE INDEX "casos_cola" ON "casos" USING btree ("estado","urgente","abierto_en");--> statement-breakpoint
CREATE INDEX "casos_clave" ON "casos" USING btree ("clave");--> statement-breakpoint
CREATE INDEX "medidas_usuario" ON "medidas" USING btree ("usuario_id","fecha");--> statement-breakpoint
CREATE INDEX "medidas_objeto" ON "medidas" USING btree ("objeto_id");--> statement-breakpoint
CREATE INDEX "medidas_vencen" ON "medidas" USING btree ("estado","hasta");--> statement-breakpoint
ALTER TABLE "reportes" ADD CONSTRAINT "reportes_caso_id_casos_id_fk" FOREIGN KEY ("caso_id") REFERENCES "public"."casos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reportes_caso" ON "reportes" USING btree ("caso_id");--> statement-breakpoint
ALTER TABLE "reportes" ADD CONSTRAINT "reportes_usuario_caso" UNIQUE("usuario_id","caso_id");--> statement-breakpoint
-- Los reportes que ya había pasan a tener un caso, sin perder ninguno.
INSERT INTO "casos" ("clave", "tipo", "objeto_id", "urgente", "abierto_en")
  SELECT "tipo" || ':' || "objeto_id" || ':', "tipo", "objeto_id", bool_or("motivo" = 'menores'), min("fecha")
  FROM "reportes" GROUP BY "tipo", "objeto_id";--> statement-breakpoint
UPDATE "reportes" r SET "caso_id" = c."id" FROM "casos" c
  WHERE c."tipo" = r."tipo" AND c."objeto_id" = r."objeto_id";--> statement-breakpoint
-- El registro de acciones solo crece: ni la API puede cambiar o quitar una fila.
CREATE FUNCTION "acciones_no_cambian"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'El registro de acciones no se puede cambiar ni borrar.';
END $$;--> statement-breakpoint
CREATE TRIGGER "acciones_solo_crece" BEFORE UPDATE OR DELETE ON "acciones_moderacion"
  FOR EACH ROW EXECUTE FUNCTION "acciones_no_cambian"();--> statement-breakpoint
CREATE TRIGGER "acciones_no_se_vacia" BEFORE TRUNCATE ON "acciones_moderacion"
  FOR EACH STATEMENT EXECUTE FUNCTION "acciones_no_cambian"();
