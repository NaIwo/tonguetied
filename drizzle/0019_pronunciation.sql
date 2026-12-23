CREATE TYPE "public"."judge" AS ENUM('off', 'local', 'azure');--> statement-breakpoint
ALTER TYPE "public"."purpose" ADD VALUE 'pronunciation';--> statement-breakpoint
CREATE TABLE "pronunciation" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"judge" "judge" DEFAULT 'off' NOT NULL,
	"region" text,
	"month_limit" integer DEFAULT 60 NOT NULL,
	"problem" text
);
--> statement-breakpoint
ALTER TABLE "pronunciation" ADD CONSTRAINT "pronunciation_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;