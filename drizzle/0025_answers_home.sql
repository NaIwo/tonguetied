-- Nobody can tell which text or lesson the answers so far have something of. They are asked for again.
DELETE FROM "answers";--> statement-breakpoint
ALTER TABLE "answers" ADD COLUMN "text_id" uuid;--> statement-breakpoint
ALTER TABLE "answers" ADD COLUMN "lesson_id" uuid;--> statement-breakpoint
ALTER TABLE "answers" ADD CONSTRAINT "answers_text_id_texts_id_fk" FOREIGN KEY ("text_id") REFERENCES "public"."texts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "answers" ADD CONSTRAINT "answers_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "answers_text_id_index" ON "answers" USING btree ("text_id");--> statement-breakpoint
CREATE INDEX "answers_lesson_id_index" ON "answers" USING btree ("lesson_id");