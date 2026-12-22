UPDATE "lessons" SET "title" = "topic" WHERE "title" IS NULL;--> statement-breakpoint
ALTER TABLE "courses" DROP COLUMN "topics";--> statement-breakpoint
ALTER TABLE "lessons" DROP COLUMN "topic";