CREATE TABLE "hard_words" (
	"course_id" uuid NOT NULL,
	"word" text NOT NULL,
	"said" text NOT NULL,
	"sounds" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"times" integer DEFAULT 1 NOT NULL,
	"step" smallint DEFAULT 0 NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"is_fine" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hard_words_course_id_word_pk" PRIMARY KEY("course_id","word")
);
--> statement-breakpoint
ALTER TABLE "hard_words" ADD CONSTRAINT "hard_words_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;