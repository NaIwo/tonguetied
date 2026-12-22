-- Start with a few popular languages. Anyone learning another one picks again.
UPDATE "users" SET "learning_language" = NULL WHERE "learning_language" NOT IN ('en', 'es', 'de', 'fr', 'it');
--> statement-breakpoint
DELETE FROM "languages" WHERE "code" NOT IN ('en', 'es', 'de', 'fr', 'it');
