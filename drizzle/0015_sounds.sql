CREATE TABLE "sounds" (
	"key" text PRIMARY KEY NOT NULL,
	"sound" "bytea" NOT NULL,
	"size" integer NOT NULL,
	"used_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "sounds_used_at_index" ON "sounds" USING btree ("used_at");