ALTER TYPE "public"."work_kind" ADD VALUE 'guide';--> statement-breakpoint
CREATE TABLE "guides" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"course_id" uuid NOT NULL,
	"unit" text NOT NULL,
	"parts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"seen" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	CONSTRAINT "guides_courseId_unit_unique" UNIQUE("course_id","unit")
);
--> statement-breakpoint
ALTER TABLE "rounds" ADD COLUMN "guide_id" uuid;--> statement-breakpoint
ALTER TABLE "works" ADD COLUMN "guide_id" uuid;--> statement-breakpoint
ALTER TABLE "guides" ADD CONSTRAINT "guides_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rounds" ADD CONSTRAINT "rounds_guide_id_guides_id_fk" FOREIGN KEY ("guide_id") REFERENCES "public"."guides"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "works" ADD CONSTRAINT "works_guide_id_guides_id_fk" FOREIGN KEY ("guide_id") REFERENCES "public"."guides"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rounds_guide_id_index" ON "rounds" USING btree ("guide_id");--> statement-breakpoint
ALTER TABLE "works" ADD CONSTRAINT "works_guideId_unique" UNIQUE("guide_id");--> statement-breakpoint
-- They were written for lessons that began with a scene, before anything was taught.
UPDATE "courses" SET "opening" = NULL;--> statement-breakpoint
DELETE FROM "lessons" WHERE "unit" IS NOT NULL
	AND NOT EXISTS (SELECT 1 FROM "messages" WHERE "messages"."lesson_id" = "lessons"."id" AND "messages"."author" = 'learner')
	AND NOT EXISTS (SELECT 1 FROM "asides" WHERE "asides"."lesson_id" = "lessons"."id");
