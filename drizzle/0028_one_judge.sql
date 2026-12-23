ALTER TABLE "pronunciation" ALTER COLUMN "judge" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "pronunciation" ALTER COLUMN "judge" SET DEFAULT 'off'::text;--> statement-breakpoint
UPDATE "pronunciation" SET "judge" = 'off' WHERE "judge" = 'local';--> statement-breakpoint
DROP TYPE "public"."judge";--> statement-breakpoint
CREATE TYPE "public"."judge" AS ENUM('off', 'azure');--> statement-breakpoint
ALTER TABLE "pronunciation" ALTER COLUMN "judge" SET DEFAULT 'off'::"public"."judge";--> statement-breakpoint
ALTER TABLE "pronunciation" ALTER COLUMN "judge" SET DATA TYPE "public"."judge" USING "judge"::"public"."judge";