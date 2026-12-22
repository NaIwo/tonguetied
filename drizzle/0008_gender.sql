CREATE TYPE "public"."gender" AS ENUM('masculine', 'feminine');--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "gender" "gender";