CREATE TABLE "solicitud_territorio" (
	"id" serial PRIMARY KEY NOT NULL,
	"organizacion_id" integer NOT NULL,
	"territorio_id" integer NOT NULL,
	"usuario_id" integer NOT NULL,
	"persona_id" integer NOT NULL,
	"tipo" text NOT NULL,
	"estado" text DEFAULT 'pendiente' NOT NULL,
	"resuelto_por" integer,
	"resuelto_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "organizacion" ADD COLUMN "mis_territorios_activo" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "solicitud_territorio" ADD CONSTRAINT "solicitud_territorio_organizacion_id_organizacion_id_fk" FOREIGN KEY ("organizacion_id") REFERENCES "public"."organizacion"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "solicitud_territorio" ADD CONSTRAINT "solicitud_territorio_territorio_id_territorio_id_fk" FOREIGN KEY ("territorio_id") REFERENCES "public"."territorio"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "solicitud_territorio" ADD CONSTRAINT "solicitud_territorio_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "solicitud_territorio" ADD CONSTRAINT "solicitud_territorio_persona_id_persona_id_fk" FOREIGN KEY ("persona_id") REFERENCES "public"."persona"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "solicitud_territorio" ADD CONSTRAINT "solicitud_territorio_resuelto_por_usuario_id_fk" FOREIGN KEY ("resuelto_por") REFERENCES "public"."usuario"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "solicitud_territorio_idx" ON "solicitud_territorio" USING btree ("territorio_id","estado");