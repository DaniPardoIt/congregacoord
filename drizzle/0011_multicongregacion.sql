ALTER TABLE "congregacion" ADD COLUMN "slug" text;--> statement-breakpoint
UPDATE "congregacion" SET "slug" = 'los-llanos' WHERE "id" = 1;--> statement-breakpoint
UPDATE "congregacion" SET "slug" = 'sur' WHERE "id" = 3;--> statement-breakpoint
ALTER TABLE "congregacion" ALTER COLUMN "slug" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "congregacion" ADD CONSTRAINT "congregacion_slug_unique" UNIQUE ("slug");--> statement-breakpoint
ALTER TABLE "congregacion" ADD CONSTRAINT "congregacion_slug_formato" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND "slug" NOT IN ('sistema', 'congregacion', 'api', 'login', 'cambiar-password'));--> statement-breakpoint
ALTER TABLE "usuario" ALTER COLUMN "congregacion_id" DROP NOT NULL;--> statement-breakpoint
UPDATE "usuario" SET "congregacion_id" = NULL WHERE "rol" = 'superadmin';--> statement-breakpoint
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_superadmin_sin_congregacion" CHECK (("rol" = 'superadmin') = ("congregacion_id" IS NULL));
