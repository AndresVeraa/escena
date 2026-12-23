CREATE TABLE "artistas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"nombre" text NOT NULL,
	"ciudad" text NOT NULL,
	"generos" text[] NOT NULL,
	"biografia_corta" text DEFAULT '' NOT NULL,
	"biografia" text DEFAULT '' NOT NULL,
	"fundador" boolean DEFAULT false NOT NULL,
	"es_ejemplo" boolean DEFAULT false NOT NULL,
	"foto_url" text NOT NULL,
	"colores" jsonb NOT NULL,
	"enlaces" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"boton_dinamico" jsonb NOT NULL,
	"tema" text DEFAULT 'tocadiscos' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "artistas_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "canciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"artista_id" uuid NOT NULL,
	"lanzamiento_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"orden" integer NOT NULL,
	"titulo" text NOT NULL,
	"duracion_segundos" integer NOT NULL,
	"audio_url" text NOT NULL,
	"envolvente_url" text,
	"historia" text,
	"explicito" boolean DEFAULT false NOT NULL,
	CONSTRAINT "canciones_artista_slug" UNIQUE("artista_id","slug"),
	CONSTRAINT "canciones_lanzamiento_orden" UNIQUE("lanzamiento_id","orden")
);
--> statement-breakpoint
CREATE TABLE "fechas_conciertos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"artista_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"fecha" text NOT NULL,
	"lugar" text NOT NULL,
	"ciudad" text NOT NULL,
	"boletas_url" text
);
--> statement-breakpoint
CREATE TABLE "lanzamientos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"artista_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"titulo" text NOT NULL,
	"tipo" text NOT NULL,
	"fecha" date NOT NULL,
	"portada_url" text NOT NULL,
	CONSTRAINT "lanzamientos_artista_slug" UNIQUE("artista_id","slug")
);
--> statement-breakpoint
CREATE TABLE "limites" (
	"clave" text PRIMARY KEY NOT NULL,
	"intentos" integer NOT NULL,
	"reinicia_en" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "correos_desarrollo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"para" text NOT NULL,
	"asunto" text NOT NULL,
	"parrafos" jsonb NOT NULL,
	"boton" jsonb,
	"fecha" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "accesos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"cuenta_externa_id" text NOT NULL,
	"proveedor" text NOT NULL,
	"contrasena_hash" text,
	"token_acceso" text,
	"token_renovacion" text,
	"token_identidad" text,
	"token_acceso_vence_en" timestamp with time zone,
	"token_renovacion_vence_en" timestamp with time zone,
	"alcance" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "acudientes" (
	"usuario_id" uuid PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"correo" text NOT NULL,
	"parentesco" text NOT NULL,
	"estado" text DEFAULT 'pendiente' NOT NULL,
	"token_hash" text,
	"token_accion" text,
	"token_vence_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "acudientes_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "consentimientos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"version" text NOT NULL,
	"textos" jsonb NOT NULL,
	"fecha" timestamp with time zone NOT NULL,
	"ip" text NOT NULL,
	"acudiente" jsonb
);
--> statement-breakpoint
CREATE TABLE "pruebas_consentimiento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"huella_correo" text NOT NULL,
	"tipo" text NOT NULL,
	"version" text NOT NULL,
	"fecha" timestamp with time zone NOT NULL,
	"borrada_en" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sesiones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"token" text NOT NULL,
	"vence_en" timestamp with time zone NOT NULL,
	"ip" text,
	"navegador" text,
	"creada_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizada_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sesiones_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre_usuario" text NOT NULL,
	"correo" text NOT NULL,
	"correo_confirmado" boolean DEFAULT false NOT NULL,
	"foto_url" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"fecha_nacimiento" date NOT NULL,
	"rol" text DEFAULT 'fan' NOT NULL,
	"estado" text DEFAULT 'activa' NOT NULL,
	"dos_pasos" boolean DEFAULT false NOT NULL,
	"mostrar_explicito" boolean DEFAULT false NOT NULL,
	"perfil_privado" boolean DEFAULT false NOT NULL,
	"borrar_en" timestamp with time zone,
	CONSTRAINT "usuarios_nombre_usuario_unique" UNIQUE("nombre_usuario"),
	CONSTRAINT "usuarios_correo_unique" UNIQUE("correo")
);
--> statement-breakpoint
CREATE TABLE "verificaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"identificador" text NOT NULL,
	"valor" text NOT NULL,
	"vence_en" timestamp with time zone NOT NULL,
	"creada_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizada_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lista_espera" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"correo" text NOT NULL,
	"fecha" timestamp with time zone NOT NULL,
	"ip" text NOT NULL,
	"confirma_mayor_de_edad" boolean NOT NULL,
	"textos_aceptados" jsonb NOT NULL,
	"version_consentimiento" text NOT NULL,
	"estado" text DEFAULT 'sin_confirmar' NOT NULL,
	CONSTRAINT "lista_espera_correo_unique" UNIQUE("correo")
);
--> statement-breakpoint
ALTER TABLE "canciones" ADD CONSTRAINT "canciones_artista_id_artistas_id_fk" FOREIGN KEY ("artista_id") REFERENCES "public"."artistas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "canciones" ADD CONSTRAINT "canciones_lanzamiento_id_lanzamientos_id_fk" FOREIGN KEY ("lanzamiento_id") REFERENCES "public"."lanzamientos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fechas_conciertos" ADD CONSTRAINT "fechas_conciertos_artista_id_artistas_id_fk" FOREIGN KEY ("artista_id") REFERENCES "public"."artistas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lanzamientos" ADD CONSTRAINT "lanzamientos_artista_id_artistas_id_fk" FOREIGN KEY ("artista_id") REFERENCES "public"."artistas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accesos" ADD CONSTRAINT "accesos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "acudientes" ADD CONSTRAINT "acudientes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consentimientos" ADD CONSTRAINT "consentimientos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sesiones" ADD CONSTRAINT "sesiones_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fechas_artista" ON "fechas_conciertos" USING btree ("artista_id");--> statement-breakpoint
CREATE INDEX "limites_reinicia_en" ON "limites" USING btree ("reinicia_en");--> statement-breakpoint
CREATE INDEX "accesos_usuario" ON "accesos" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "consentimientos_usuario" ON "consentimientos" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "sesiones_usuario" ON "sesiones" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "usuarios_borrar_en" ON "usuarios" USING btree ("borrar_en");--> statement-breakpoint
CREATE INDEX "verificaciones_identificador" ON "verificaciones" USING btree ("identificador");