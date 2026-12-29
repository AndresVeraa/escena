CREATE TABLE "fallas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"texto" text NOT NULL,
	"pagina" text NOT NULL,
	"equipo" text NOT NULL,
	"creada" timestamp with time zone DEFAULT now() NOT NULL,
	"resuelta_en" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "codigos_fundador" ADD COLUMN "reservado_por" uuid;--> statement-breakpoint
ALTER TABLE "fallas" ADD CONSTRAINT "fallas_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fallas_usuario" ON "fallas" USING btree ("usuario_id");--> statement-breakpoint
ALTER TABLE "codigos_fundador" ADD CONSTRAINT "codigos_fundador_reservado_por_usuarios_id_fk" FOREIGN KEY ("reservado_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "codigos_fundador_reservado_por" ON "codigos_fundador" USING btree ("reservado_por");