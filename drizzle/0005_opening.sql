CREATE TYPE "public"."teacher_style" AS ENUM('warm', 'cheeky', 'direct');--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "opening" jsonb;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "teacher_style" "teacher_style" DEFAULT 'warm' NOT NULL;