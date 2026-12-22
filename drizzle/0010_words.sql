CREATE TYPE "public"."card_design" AS ENUM('tongue', 'midnight', 'moss', 'orbit', 'ink', 'paper', 'blueprint', 'poster');--> statement-breakpoint
CREATE TYPE "public"."card_state" AS ENUM('new', 'learning', 'review', 'relearning');--> statement-breakpoint
CREATE TYPE "public"."direction" AS ENUM('recognise', 'produce');--> statement-breakpoint
CREATE TYPE "public"."word_kind" AS ENUM('noun', 'verb', 'adjective', 'adverb', 'phrase', 'other');--> statement-breakpoint
CREATE TYPE "public"."word_link" AS ENUM('family', 'similar', 'opposite', 'confusable');--> statement-breakpoint
CREATE TABLE "asides" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"lesson_id" uuid NOT NULL,
	"message_id" uuid NOT NULL,
	"quote" text DEFAULT '' NOT NULL,
	"question" text NOT NULL,
	"answer" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cards" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"word_id" uuid NOT NULL,
	"direction" "direction" NOT NULL,
	"state" "card_state" DEFAULT 'new' NOT NULL,
	"due" timestamp with time zone DEFAULT now() NOT NULL,
	"interval" integer DEFAULT 0 NOT NULL,
	"stability" double precision,
	"difficulty" double precision,
	"step" smallint DEFAULT 0 NOT NULL,
	"reps" integer DEFAULT 0 NOT NULL,
	"lapses" integer DEFAULT 0 NOT NULL,
	"last_review" timestamp with time zone,
	"suspended" boolean DEFAULT false NOT NULL,
	CONSTRAINT "cards_wordId_direction_unique" UNIQUE("word_id","direction")
);
--> statement-breakpoint
CREATE TABLE "imports" (
	"course_id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"summary" jsonb NOT NULL,
	"content" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reviews" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"card_id" uuid NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"rating" smallint NOT NULL,
	"state" "card_state" NOT NULL,
	"interval" integer NOT NULL,
	"took" integer DEFAULT 0 NOT NULL,
	"before" jsonb,
	CONSTRAINT "reviews_cardId_at_unique" UNIQUE("card_id","at")
);
--> statement-breakpoint
CREATE TABLE "word_links" (
	"word_id" uuid NOT NULL,
	"other_id" uuid NOT NULL,
	"how" "word_link" NOT NULL,
	CONSTRAINT "word_links_word_id_other_id_pk" PRIMARY KEY("word_id","other_id")
);
--> statement-breakpoint
CREATE TABLE "words" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"course_id" uuid NOT NULL,
	"term" text NOT NULL,
	"key" text NOT NULL,
	"article" text DEFAULT '' NOT NULL,
	"forms" text[] DEFAULT '{}' NOT NULL,
	"meaning" text DEFAULT '' NOT NULL,
	"kind" "word_kind" DEFAULT 'other' NOT NULL,
	"topic" text DEFAULT '' NOT NULL,
	"example" text DEFAULT '' NOT NULL,
	"example_meaning" text DEFAULT '' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"known" boolean DEFAULT false NOT NULL,
	"draft" boolean DEFAULT false NOT NULL,
	"context" text DEFAULT '' NOT NULL,
	"lesson_id" uuid,
	"anki_guid" text,
	"anki_aliases" text[] DEFAULT '{}' NOT NULL,
	"anki_deck" text,
	"exported_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "words_courseId_key_article_unique" UNIQUE("course_id","key","article")
);
--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "proposal" jsonb;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "topics" jsonb;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "card_design" "card_design" DEFAULT 'tongue' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "card_direction" "direction";--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "new_per_day" integer DEFAULT 20 NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "reviews_per_day" integer DEFAULT 200 NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "retention" smallint DEFAULT 90 NOT NULL;--> statement-breakpoint
ALTER TABLE "asides" ADD CONSTRAINT "asides_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asides" ADD CONSTRAINT "asides_message_id_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cards" ADD CONSTRAINT "cards_word_id_words_id_fk" FOREIGN KEY ("word_id") REFERENCES "public"."words"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "imports" ADD CONSTRAINT "imports_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_card_id_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "word_links" ADD CONSTRAINT "word_links_word_id_words_id_fk" FOREIGN KEY ("word_id") REFERENCES "public"."words"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "word_links" ADD CONSTRAINT "word_links_other_id_words_id_fk" FOREIGN KEY ("other_id") REFERENCES "public"."words"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "words" ADD CONSTRAINT "words_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "words" ADD CONSTRAINT "words_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "asides_lesson_id_index" ON "asides" USING btree ("lesson_id");--> statement-breakpoint
CREATE INDEX "asides_message_id_index" ON "asides" USING btree ("message_id");--> statement-breakpoint
CREATE INDEX "word_links_other_id_index" ON "word_links" USING btree ("other_id");--> statement-breakpoint
CREATE INDEX "words_lesson_id_index" ON "words" USING btree ("lesson_id");