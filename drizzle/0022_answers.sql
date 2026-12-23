CREATE TABLE "answers" (
	"key" text PRIMARY KEY NOT NULL,
	"course_id" uuid NOT NULL,
	"answer" jsonb NOT NULL,
	"used_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "answers" ADD CONSTRAINT "answers_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "answers_used_at_index" ON "answers" USING btree ("used_at");--> statement-breakpoint
CREATE INDEX "answers_course_id_index" ON "answers" USING btree ("course_id");