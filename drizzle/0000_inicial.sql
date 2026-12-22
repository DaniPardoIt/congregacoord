CREATE TYPE "public"."rol" AS ENUM('admin', 'editor', 'lector');--> statement-breakpoint
CREATE TABLE "asignacion" (
	"id" serial PRIMARY KEY NOT NULL,
	"organizacion_id" integer NOT NULL,
	"territorio_id" integer NOT NULL,
	"persona_id" integer,
	"fecha_inicio" date NOT NULL,
	"fecha_fin" date,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "asignacion_fechas_ck" CHECK ("asignacion"."fecha_fin" IS NULL OR "asignacion"."fecha_fin" >= "asignacion"."fecha_inicio")
);
--> statement-breakpoint
CREATE TABLE "organizacion" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"dias_warning" integer DEFAULT 90 NOT NULL,
	"dias_ko" integer DEFAULT 120 NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "persona" (
	"id" serial PRIMARY KEY NOT NULL,
	"organizacion_id" integer NOT NULL,
	"nombre" text NOT NULL,
	"nombre_normalizado" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "territorio" (
	"id" serial PRIMARY KEY NOT NULL,
	"organizacion_id" integer NOT NULL,
	"zona_id" integer NOT NULL,
	"codigo" text NOT NULL,
	"nombre" text,
	"informacion_adicional" text,
	"en_revision" boolean DEFAULT false NOT NULL,
	"ultima_completada_previa" date,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "usuario" (
	"id" serial PRIMARY KEY NOT NULL,
	"organizacion_id" integer NOT NULL,
	"email" text NOT NULL,
	"nombre" text NOT NULL,
	"password_hash" text NOT NULL,
	"rol" "rol" DEFAULT 'lector' NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usuario_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "zona" (
	"id" serial PRIMARY KEY NOT NULL,
	"organizacion_id" integer NOT NULL,
	"nombre" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "asignacion" ADD CONSTRAINT "asignacion_organizacion_id_organizacion_id_fk" FOREIGN KEY ("organizacion_id") REFERENCES "public"."organizacion"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asignacion" ADD CONSTRAINT "asignacion_territorio_id_territorio_id_fk" FOREIGN KEY ("territorio_id") REFERENCES "public"."territorio"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asignacion" ADD CONSTRAINT "asignacion_persona_id_persona_id_fk" FOREIGN KEY ("persona_id") REFERENCES "public"."persona"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "persona" ADD CONSTRAINT "persona_organizacion_id_organizacion_id_fk" FOREIGN KEY ("organizacion_id") REFERENCES "public"."organizacion"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "territorio" ADD CONSTRAINT "territorio_organizacion_id_organizacion_id_fk" FOREIGN KEY ("organizacion_id") REFERENCES "public"."organizacion"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "territorio" ADD CONSTRAINT "territorio_zona_id_zona_id_fk" FOREIGN KEY ("zona_id") REFERENCES "public"."zona"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_organizacion_id_organizacion_id_fk" FOREIGN KEY ("organizacion_id") REFERENCES "public"."organizacion"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zona" ADD CONSTRAINT "zona_organizacion_id_organizacion_id_fk" FOREIGN KEY ("organizacion_id") REFERENCES "public"."organizacion"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "asignacion_abierta_uq" ON "asignacion" USING btree ("territorio_id") WHERE "asignacion"."fecha_fin" IS NULL;--> statement-breakpoint
CREATE INDEX "asignacion_territorio_idx" ON "asignacion" USING btree ("territorio_id","fecha_inicio");--> statement-breakpoint
CREATE INDEX "asignacion_persona_idx" ON "asignacion" USING btree ("persona_id");--> statement-breakpoint
CREATE INDEX "persona_org_norm_idx" ON "persona" USING btree ("organizacion_id","nombre_normalizado");--> statement-breakpoint
CREATE UNIQUE INDEX "territorio_org_codigo_uq" ON "territorio" USING btree ("organizacion_id","codigo");--> statement-breakpoint
CREATE UNIQUE INDEX "zona_org_nombre_uq" ON "zona" USING btree ("organizacion_id","nombre");