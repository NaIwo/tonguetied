ALTER TABLE "texts" ADD COLUMN "read_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "texts" ADD COLUMN "finished_at" timestamp with time zone;--> statement-breakpoint
-- Nobody could say so before. Those whose last page was open last are most likely over.
UPDATE "texts" SET "finished_at" = "created_at" WHERE "title" <> '' AND "position" >= (
	SELECT count(*) FROM "text_pages" WHERE "text_pages"."text_id" = "texts"."id"
);--> statement-breakpoint
-- What was saved had no flashcards until somebody asked for them. Now it comes back by itself.
INSERT INTO "cards" ("word_id", "direction")
SELECT "words"."id", "directions"."direction"
FROM "words"
JOIN "courses" ON "courses"."id" = "words"."course_id"
JOIN "users" ON "users"."id" = "courses"."user_id"
CROSS JOIN unnest(enum_range(NULL::"direction")) AS "directions" ("direction")
WHERE NOT "words"."known"
	AND ("users"."card_direction" IS NULL OR "users"."card_direction" = "directions"."direction")
	AND NOT EXISTS (SELECT 1 FROM "cards" WHERE "cards"."word_id" = "words"."id");
