ALTER TABLE "organizacion" RENAME TO "congregacion";--> statement-breakpoint
ALTER SEQUENCE "organizacion_id_seq" RENAME TO "congregacion_id_seq";--> statement-breakpoint
ALTER INDEX "organizacion_pkey" RENAME TO "congregacion_pkey";--> statement-breakpoint
ALTER TABLE "asignacion" RENAME COLUMN "organizacion_id" TO "congregacion_id";--> statement-breakpoint
ALTER TABLE "persona" RENAME COLUMN "organizacion_id" TO "congregacion_id";--> statement-breakpoint
ALTER TABLE "solicitud_territorio" RENAME COLUMN "organizacion_id" TO "congregacion_id";--> statement-breakpoint
ALTER TABLE "territorio" RENAME COLUMN "organizacion_id" TO "congregacion_id";--> statement-breakpoint
ALTER TABLE "usuario" RENAME COLUMN "organizacion_id" TO "congregacion_id";--> statement-breakpoint
ALTER TABLE "zona" RENAME COLUMN "organizacion_id" TO "congregacion_id";--> statement-breakpoint
ALTER TABLE "asignacion" RENAME CONSTRAINT "asignacion_organizacion_id_organizacion_id_fk" TO "asignacion_congregacion_id_congregacion_id_fk";--> statement-breakpoint
ALTER TABLE "persona" RENAME CONSTRAINT "persona_organizacion_id_organizacion_id_fk" TO "persona_congregacion_id_congregacion_id_fk";--> statement-breakpoint
ALTER TABLE "solicitud_territorio" RENAME CONSTRAINT "solicitud_territorio_organizacion_id_organizacion_id_fk" TO "solicitud_territorio_congregacion_id_congregacion_id_fk";--> statement-breakpoint
ALTER TABLE "territorio" RENAME CONSTRAINT "territorio_organizacion_id_organizacion_id_fk" TO "territorio_congregacion_id_congregacion_id_fk";--> statement-breakpoint
ALTER TABLE "usuario" RENAME CONSTRAINT "usuario_organizacion_id_organizacion_id_fk" TO "usuario_congregacion_id_congregacion_id_fk";--> statement-breakpoint
ALTER TABLE "zona" RENAME CONSTRAINT "zona_organizacion_id_organizacion_id_fk" TO "zona_congregacion_id_congregacion_id_fk";--> statement-breakpoint
ALTER INDEX "persona_org_norm_idx" RENAME TO "persona_congregacion_norm_idx";--> statement-breakpoint
ALTER INDEX "territorio_org_codigo_uq" RENAME TO "territorio_congregacion_codigo_uq";--> statement-breakpoint
ALTER INDEX "zona_org_nombre_uq" RENAME TO "zona_congregacion_nombre_uq";--> statement-breakpoint
CREATE TABLE "complemento_config" (
	"id" serial PRIMARY KEY NOT NULL,
	"congregacion_id" integer NOT NULL,
	"complemento" text NOT NULL,
	"activo" boolean DEFAULT false NOT NULL,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "complemento_config" ADD CONSTRAINT "complemento_config_congregacion_id_congregacion_id_fk" FOREIGN KEY ("congregacion_id") REFERENCES "public"."congregacion"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "complemento_config_uq" ON "complemento_config" USING btree ("congregacion_id","complemento");--> statement-breakpoint
INSERT INTO "complemento_config" ("congregacion_id", "complemento", "activo", "config")
SELECT "id", 'territorios', true, jsonb_build_object(
	'semaforo', jsonb_build_object('diasAviso', "dias_warning", 'diasCaducado', "dias_ko"),
	'misTerritorios', jsonb_build_object('activo', "mis_territorios_activo")
) FROM "congregacion";--> statement-breakpoint
ALTER TABLE "congregacion" DROP COLUMN "dias_warning";--> statement-breakpoint
ALTER TABLE "congregacion" DROP COLUMN "dias_ko";--> statement-breakpoint
ALTER TABLE "congregacion" DROP COLUMN "mis_territorios_activo";
