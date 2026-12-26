CREATE TABLE "correos_pendientes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"contenido" text NOT NULL,
	"intentos" integer DEFAULT 0 NOT NULL,
	"proximo_intento" timestamp with time zone NOT NULL,
	"creado" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "correos_pendientes_proximo" ON "correos_pendientes" USING btree ("proximo_intento");