ALTER TYPE "public"."rol" ADD VALUE IF NOT EXISTS 'superadmin' BEFORE 'admin';--> statement-breakpoint
ALTER TABLE "usuario" DROP COLUMN IF EXISTS "superadmin";
