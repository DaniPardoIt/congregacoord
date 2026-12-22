ALTER TABLE "usuario" ADD COLUMN "persona_id" integer;--> statement-breakpoint
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_persona_id_persona_id_fk" FOREIGN KEY ("persona_id") REFERENCES "public"."persona"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "usuario_persona_uq" ON "usuario" USING btree ("persona_id");