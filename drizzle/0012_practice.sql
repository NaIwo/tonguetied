CREATE TYPE "public"."answer_mode" AS ENUM('choose', 'type');--> statement-breakpoint
CREATE TYPE "public"."clip_form" AS ENUM('conversation', 'message', 'announcement', 'story', 'interview');--> statement-breakpoint
CREATE TYPE "public"."result" AS ENUM('right', 'close', 'wrong');--> statement-breakpoint
CREATE TYPE "public"."unit_state" AS ENUM('done', 'claimed', 'skipped');--> statement-breakpoint
CREATE TABLE "can_dos" (
	"course_id" uuid NOT NULL,
	"unit" text NOT NULL,
	"can" smallint NOT NULL,
	"score" real DEFAULT 0 NOT NULL,
	"occasions" smallint DEFAULT 0 NOT NULL,
	"produced" boolean DEFAULT false NOT NULL,
	"due" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "can_dos_course_id_unit_can_pk" PRIMARY KEY("course_id","unit","can")
);
--> statement-breakpoint
CREATE TABLE "clips" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"course_id" uuid NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"form" "clip_form" NOT NULL,
	"about" text DEFAULT '' NOT NULL,
	"unit" text,
	"lines" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exercises" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"round_id" uuid NOT NULL,
	"number" smallint NOT NULL,
	"content" jsonb NOT NULL,
	"answer" text,
	"result" "result",
	"helped" boolean DEFAULT false NOT NULL,
	"answered_at" timestamp with time zone,
	CONSTRAINT "exercises_roundId_number_unique" UNIQUE("round_id","number")
);
--> statement-breakpoint
CREATE TABLE "rounds" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"course_id" uuid NOT NULL,
	"clip_id" uuid,
	"unit" text,
	"about" text DEFAULT '' NOT NULL,
	"kind" text,
	"mode" "answer_mode" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "unit_states" (
	"course_id" uuid NOT NULL,
	"unit" text NOT NULL,
	"state" "unit_state" NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "unit_states_course_id_unit_pk" PRIMARY KEY("course_id","unit")
);
--> statement-breakpoint
CREATE TABLE "usage" (
	"user_id" uuid NOT NULL,
	"day" date DEFAULT now() NOT NULL,
	"task" text NOT NULL,
	"model" text NOT NULL,
	"calls" integer DEFAULT 0 NOT NULL,
	"input" integer DEFAULT 0 NOT NULL,
	"cache_writes" integer DEFAULT 0 NOT NULL,
	"cache_reads" integer DEFAULT 0 NOT NULL,
	"output" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "usage_user_id_day_task_model_pk" PRIMARY KEY("user_id","day","task","model")
);
--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "unit" text;--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "unit" text;--> statement-breakpoint
ALTER TABLE "texts" ADD COLUMN "unit" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "follow_path" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "answer_mode" "answer_mode" DEFAULT 'choose' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "strict_accents" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "round_length" smallint DEFAULT 8 NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "unwanted_kinds" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "listening_speed" smallint DEFAULT 100 NOT NULL;--> statement-breakpoint
ALTER TABLE "can_dos" ADD CONSTRAINT "can_dos_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clips" ADD CONSTRAINT "clips_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_round_id_rounds_id_fk" FOREIGN KEY ("round_id") REFERENCES "public"."rounds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rounds" ADD CONSTRAINT "rounds_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rounds" ADD CONSTRAINT "rounds_clip_id_clips_id_fk" FOREIGN KEY ("clip_id") REFERENCES "public"."clips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_states" ADD CONSTRAINT "unit_states_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usage" ADD CONSTRAINT "usage_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "clips_course_id_index" ON "clips" USING btree ("course_id");--> statement-breakpoint
CREATE INDEX "rounds_course_id_index" ON "rounds" USING btree ("course_id");--> statement-breakpoint
CREATE INDEX "rounds_clip_id_index" ON "rounds" USING btree ("clip_id");