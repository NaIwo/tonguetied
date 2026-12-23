CREATE TYPE "public"."work_kind" AS ENUM('round', 'clip', 'text', 'copy');--> statement-breakpoint
CREATE TABLE "works" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"course_id" uuid NOT NULL,
	"kind" "work_kind" NOT NULL,
	"round_id" uuid,
	"clip_id" uuid,
	"text_id" uuid,
	"size" smallint DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"failure" text,
	"opened_at" timestamp with time zone,
	CONSTRAINT "works_roundId_unique" UNIQUE("round_id"),
	CONSTRAINT "works_clipId_unique" UNIQUE("clip_id"),
	CONSTRAINT "works_textId_unique" UNIQUE("text_id")
);
--> statement-breakpoint
ALTER TABLE "rounds" ADD COLUMN "length" smallint DEFAULT 8 NOT NULL;--> statement-breakpoint
ALTER TABLE "works" ADD CONSTRAINT "works_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "works" ADD CONSTRAINT "works_round_id_rounds_id_fk" FOREIGN KEY ("round_id") REFERENCES "public"."rounds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "works" ADD CONSTRAINT "works_clip_id_clips_id_fk" FOREIGN KEY ("clip_id") REFERENCES "public"."clips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "works" ADD CONSTRAINT "works_text_id_texts_id_fk" FOREIGN KEY ("text_id") REFERENCES "public"."texts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "works_course_id_index" ON "works" USING btree ("course_id");--> statement-breakpoint
CREATE INDEX "works_kind_ended_at_index" ON "works" USING btree ("kind","ended_at");