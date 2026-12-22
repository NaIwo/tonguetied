ALTER TABLE "mistakes" ALTER COLUMN "message_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "mistakes" ADD COLUMN "course_id" uuid;--> statement-breakpoint
UPDATE "mistakes" SET "course_id" = "lessons"."course_id" FROM "messages" JOIN "lessons" ON "lessons"."id" = "messages"."lesson_id" WHERE "messages"."id" = "mistakes"."message_id";--> statement-breakpoint
ALTER TABLE "mistakes" ALTER COLUMN "course_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "mistakes" ADD CONSTRAINT "mistakes_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mistakes_course_id_index" ON "mistakes" USING btree ("course_id");