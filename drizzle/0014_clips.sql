ALTER TABLE "clips" ALTER COLUMN "form" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "clips" ADD COLUMN "situation" text DEFAULT '' NOT NULL;