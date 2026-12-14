ALTER TABLE "learning_records" ADD COLUMN "sessions" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "learning_records" ADD COLUMN "timed_questions" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "learning_records" ADD COLUMN "timed_correct" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "learning_records" ADD COLUMN "weighted_questions" real DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "learning_records" ADD COLUMN "weighted_correct" real DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "learning_records" ADD COLUMN "pattern_clean_counts" jsonb DEFAULT '{}'::jsonb;--> statement-breakpoint
-- Backfill (hand-added): sessions gets an honest lower bound from data the
-- server already has (streak, or 1 when questions were attempted).
-- Timed/weighted counters stay 0: past timed performance was cache-only in
-- browsers and must not be invented server-side; clients merge richer
-- local evidence upward on their next recorded session.
UPDATE "learning_records" SET "sessions" = GREATEST("streak", CASE WHEN "attempts" > 0 THEN 1 ELSE 0 END) WHERE "sessions" = 0;
