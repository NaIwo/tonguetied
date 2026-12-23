CREATE TYPE "public"."aloud" AS ENUM('matters', 'all', 'never');--> statement-breakpoint
CREATE TYPE "public"."in_writing" AS ENUM('all', 'matters', 'end');--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "take_id" uuid;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "mispronounced" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "mistakes" ADD COLUMN "is_held" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "corrects_in_writing" "in_writing" DEFAULT 'all' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "corrects_aloud" "aloud" DEFAULT 'matters' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "corrects_pronunciation" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_takeId_unique" UNIQUE("take_id");