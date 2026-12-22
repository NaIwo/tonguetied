CREATE TYPE "public"."note_kind" AS ENUM('explain', 'examples', 'rephrase', 'question');--> statement-breakpoint
CREATE TABLE "notes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"page_id" uuid NOT NULL,
	"start" integer NOT NULL,
	"quote" text NOT NULL,
	"kind" "note_kind" NOT NULL,
	"question" text DEFAULT '' NOT NULL,
	"answer" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "text_pages" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"text_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"body" text NOT NULL,
	"glosses" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_explained" boolean DEFAULT false NOT NULL,
	CONSTRAINT "text_pages_textId_number_unique" UNIQUE("text_id","number")
);
--> statement-breakpoint
CREATE TABLE "texts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"course_id" uuid NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"request" jsonb,
	"position" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "text_ideas" jsonb;--> statement-breakpoint
ALTER TABLE "words" ADD COLUMN "text_id" uuid;--> statement-breakpoint
ALTER TABLE "notes" ADD CONSTRAINT "notes_page_id_text_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."text_pages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "text_pages" ADD CONSTRAINT "text_pages_text_id_texts_id_fk" FOREIGN KEY ("text_id") REFERENCES "public"."texts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "texts" ADD CONSTRAINT "texts_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notes_page_id_index" ON "notes" USING btree ("page_id");--> statement-breakpoint
CREATE INDEX "texts_course_id_index" ON "texts" USING btree ("course_id");--> statement-breakpoint
ALTER TABLE "words" ADD CONSTRAINT "words_text_id_texts_id_fk" FOREIGN KEY ("text_id") REFERENCES "public"."texts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "words_text_id_index" ON "words" USING btree ("text_id");