ALTER TABLE "usuario" ALTER COLUMN "password_hash" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "usuario" ADD COLUMN "google_sub" text;--> statement-breakpoint
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_google_sub_unique" UNIQUE("google_sub");