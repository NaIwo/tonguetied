ALTER TABLE "lessons" ADD COLUMN "topic" jsonb;--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "ideas" text[] DEFAULT '{}' NOT NULL;