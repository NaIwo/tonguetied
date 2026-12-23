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
CREATE TABLE "sound_tips" (
	"language" text NOT NULL,
	"explained" text NOT NULL,
	"native" text NOT NULL,
	"about" text NOT NULL,
	"tip" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sound_tips_language_explained_native_about_pk" PRIMARY KEY("language","explained","native","about")
);
--> statement-breakpoint
ALTER TABLE "hard_words" ADD CONSTRAINT "hard_words_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sound_tips" ADD CONSTRAINT "sound_tips_language_languages_code_fk" FOREIGN KEY ("language") REFERENCES "public"."languages"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sound_tips" ADD CONSTRAINT "sound_tips_explained_languages_code_fk" FOREIGN KEY ("explained") REFERENCES "public"."languages"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sound_tips" ADD CONSTRAINT "sound_tips_native_languages_code_fk" FOREIGN KEY ("native") REFERENCES "public"."languages"("code") ON DELETE no action ON UPDATE no action;