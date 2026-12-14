ALTER TABLE "questions" ADD COLUMN IF NOT EXISTS "external_id" varchar(255);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "questions_external_id_unique" ON "questions" ("external_id") WHERE "external_id" IS NOT NULL;
