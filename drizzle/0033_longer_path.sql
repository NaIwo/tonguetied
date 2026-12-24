-- The path has more units now. Everybody stays where they are in every level, and nobody is sent back:
-- what is new before that place, or right before something that is over, counts as left out.
WITH "before" ("level", "place", "unit") AS (
	VALUES
		('A1', 1, 'first-words'), ('A1', 2, 'about-me'), ('A1', 3, 'numbers'), ('A1', 4, 'at-the-cafe'),
		('A1', 5, 'family-and-friends'), ('A1', 6, 'my-things'), ('A1', 7, 'likes'), ('A1', 8, 'days-and-times'),
		('A1', 9, 'my-day'), ('A1', 10, 'buying-food'), ('A1', 11, 'around-town'), ('A1', 12, 'getting-around'),
		('A1', 13, 'my-home'), ('A1', 14, 'clothes'), ('A1', 15, 'making-plans'), ('A1', 16, 'last-weekend'),
		('A2', 17, 'small-talk'), ('A2', 18, 'trips'), ('A2', 19, 'people'), ('A2', 20, 'choosing'),
		('A2', 21, 'eating-out'), ('A2', 22, 'feeling-ill'), ('A2', 23, 'appointments'), ('A2', 24, 'travelling'),
		('A2', 25, 'work-and-study'), ('A2', 26, 'life-at-home'), ('A2', 27, 'looking-ahead'),
		('A2', 28, 'childhood'), ('A2', 29, 'what-i-think'), ('A2', 30, 'mishaps'),
		('B1', 31, 'telling-stories'), ('B1', 32, 'feelings'), ('B1', 33, 'agreeing'), ('B1', 34, 'advice'),
		('B1', 35, 'hopes'), ('B1', 36, 'travel-trouble'), ('B1', 37, 'getting-a-job'), ('B1', 38, 'life-changes'),
		('B1', 39, 'how-it-works'), ('B1', 40, 'news'), ('B1', 41, 'passing-on'), ('B1', 42, 'what-if'),
		('B2', 43, 'making-a-case'), ('B2', 44, 'regrets'), ('B2', 45, 'reviews'), ('B2', 46, 'society'),
		('B2', 47, 'science-and-technology'), ('B2', 48, 'meetings'), ('B2', 49, 'formal-writing'),
		('B2', 50, 'reporting'), ('B2', 51, 'numbers-and-trends'), ('B2', 52, 'everyday-idiom'),
		('C1', 53, 'presenting'), ('C1', 54, 'between-the-lines'), ('C1', 55, 'changing-tone'),
		('C1', 56, 'persuading'), ('C1', 57, 'research-writing'), ('C1', 58, 'delicate-talks'),
		('C1', 59, 'your-field'), ('C1', 60, 'vivid-stories'),
		('C2', 61, 'shades-of-meaning'), ('C2', 62, 'wordplay'), ('C2', 63, 'great-writing'),
		('C2', 64, 'many-voices'), ('C2', 65, 'bridging'), ('C2', 66, 'own-voice')
), "added" ("level", "next", "unit") AS (
	-- "next" is the place of what comes after it and was there before.
	VALUES
		('A1', 3, 'how-it-sounds'), ('A1', 5, 'a-first-conversation'), ('A1', 6, 'countries-and-languages'),
		('A1', 7, 'work-and-school'), ('A1', 8, 'this-is-me'), ('A1', 10, 'right-now'), ('A1', 10, 'weather'),
		('A1', 10, 'birthdays'), ('A1', 10, 'an-ordinary-week'), ('A1', 13, 'a-place-to-stay'),
		('A1', 14, 'a-day-in-town'), ('A1', 15, 'how-i-feel'), ('A1', 15, 'what-i-can'),
		('A1', NULL, 'a-weekend-together'),
		('A2', 19, 'have-you-ever'), ('A2', 19, 'free-time'), ('A2', 19, 'messages'), ('A2', 19, 'catching-up'),
		('A2', 20, 'describing-things'), ('A2', 21, 'my-town'), ('A2', 21, 'nature'), ('A2', 21, 'a-guest-in-town'),
		('A2', 22, 'cooking'), ('A2', 22, 'guests'), ('A2', 22, 'neighbours'), ('A2', 22, 'customs'),
		('A2', 22, 'dinner-for-friends'), ('A2', 23, 'staying-well'), ('A2', 24, 'bank-and-post'),
		('A2', 24, 'services'), ('A2', 24, 'a-busy-day'), ('A2', 26, 'learning-a-language'), ('A2', 26, 'rules'),
		('A2', 26, 'phone-and-apps'), ('A2', 26, 'a-first-week-abroad'), ('A2', 27, 'renting'),
		('A2', NULL, 'then-and-now'),
		('B1', 32, 'old-friends'), ('B1', 33, 'missing-word'), ('B1', 33, 'a-life-story'),
		('B1', 33, 'an-evening-of-stories'), ('B1', 34, 'city-or-country'), ('B1', 35, 'living-well'),
		('B1', 36, 'a-friend-asks'), ('B1', 37, 'complaining'), ('B1', 37, 'misunderstandings'),
		('B1', 37, 'emergency'), ('B1', 37, 'guesses'), ('B1', 37, 'a-day-gone-wrong'),
		('B1', 38, 'working-together'), ('B1', 38, 'learning'), ('B1', 38, 'offices'), ('B1', 38, 'short-talk'),
		('B1', 38, 'the-new-job'), ('B1', 39, 'moving-house'), ('B1', 39, 'money'), ('B1', 39, 'online-life'),
		('B1', 40, 'a-new-start'), ('B1', 41, 'environment'), ('B1', 41, 'history'), ('B1', 41, 'other-customs'),
		('B1', 41, 'your-opinion'), ('B1', 41, 'a-letter-to-the-paper'), ('B1', 41, 'books-and-films'),
		('B1', 41, 'a-night-out'), ('B1', 42, 'crime-story'), ('B1', NULL, 'a-story-of-your-own'),
		('B2', 44, 'for-and-against'), ('B2', 44, 'yes-but'), ('B2', 44, 'emphasis'), ('B2', 44, 'thinking-aloud'),
		('B2', 44, 'the-debate'), ('B2', 45, 'what-must-have-happened'), ('B2', 45, 'generations'),
		('B2', 45, 'suspense'), ('B2', 45, 'characters'), ('B2', 45, 'looking-back-together'),
		('B2', 46, 'art-and-taste'), ('B2', 46, 'reading-fiction'), ('B2', 46, 'getting-the-joke'),
		('B2', 46, 'full-speed'), ('B2', 46, 'a-culture-weekend'), ('B2', 47, 'politics'),
		('B2', 47, 'law-and-justice'), ('B2', 47, 'home-and-away'), ('B2', 47, 'settling-an-argument'),
		('B2', 47, 'the-town-meeting'), ('B2', 48, 'climate'), ('B2', 48, 'body-and-mind'),
		('B2', 48, 'how-it-is-made'), ('B2', 48, 'lectures'), ('B2', 48, 'science-for-everybody'),
		('B2', 49, 'working-life'), ('B2', 49, 'applying'), ('B2', 49, 'negotiating'),
		('B2', 50, 'a-project-from-start-to-end'), ('B2', 51, 'can-you-trust-it'), ('B2', 52, 'adverts'),
		('B2', NULL, 'the-whole-picture'),
		('C1', 54, 'in-plain-words'), ('C1', 54, 'saying-it-with-effect'), ('C1', 54, 'leading-a-discussion'),
		('C1', 54, 'long-talks'), ('C1', 54, 'your-talk'), ('C1', 55, 'humour-and-irony'),
		('C1', 55, 'fact-and-opinion'), ('C1', 55, 'figures-of-speech'), ('C1', 55, 'without-subtitles'),
		('C1', 55, 'what-was-meant'), ('C1', 56, 'how-people-talk'), ('C1', 56, 'words-that-belong-together'),
		('C1', 56, 'false-friends'), ('C1', 56, 'official-style'), ('C1', 56, 'one-message-three-readers'),
		('C1', 57, 'the-essay'), ('C1', 57, 'under-fire'), ('C1', 57, 'right-and-wrong'),
		('C1', 57, 'the-interview'), ('C1', 57, 'the-hearing'), ('C1', 58, 'holding-together'),
		('C1', 58, 'careful-claims'), ('C1', 58, 'the-report'), ('C1', 58, 'small-print'),
		('C1', 58, 'the-long-text'), ('C1', 59, 'honest-feedback'), ('C1', 59, 'between-two-sides'),
		('C1', 59, 'reaching-agreement'), ('C1', 59, 'difficult-letters'), ('C1', 59, 'peace-in-the-house'),
		('C1', 60, 'making-words'), ('C1', 60, 'two-languages'), ('C1', 60, 'novels'), ('C1', NULL, 'your-evening'),
		('C2', 62, 'the-right-word'), ('C2', 62, 'fine-tuning'), ('C2', 62, 'abstract-ideas'),
		('C2', 62, 'in-one-sentence'), ('C2', 62, 'to-the-letter'), ('C2', 63, 'satire'),
		('C2', 63, 'understatement'), ('C2', 63, 'allusions'), ('C2', 63, 'quick-replies'),
		('C2', 63, 'the-long-table'), ('C2', 64, 'poetry'), ('C2', 64, 'narrators'), ('C2', 64, 'on-stage'),
		('C2', 64, 'translating'), ('C2', 64, 'literary-evening'), ('C2', 65, 'older-language'),
		('C2', 65, 'new-words-and-slang'), ('C2', 65, 'law-and-power'), ('C2', 65, 'switching'),
		('C2', 65, 'journey-through-the-language'), ('C2', 65, 'the-long-essay'), ('C2', 65, 'taking-it-apart'),
		('C2', 65, 'speeches'), ('C2', 65, 'hard-questions'), ('C2', 65, 'the-column'),
		('C2', 65, 'the-big-question'), ('C2', 66, 'interpreting'), ('C2', 66, 'in-the-chair'),
		('C2', 66, 'high-stakes'), ('C2', 66, 'explaining-a-culture'), ('C2', 66, 'the-summit'),
		('C2', NULL, 'a-few-words'), ('C2', NULL, 'a-portrait'), ('C2', NULL, 'only-you'),
		('C2', NULL, 'passing-it-on'), ('C2', NULL, 'your-book')
), "open" AS (
	SELECT c."id", c."unit" AS "chosen", b."unit", b."level", b."place", b."level" = c."level"::text AS "is_here",
		b."place" < coalesce((SELECT m."place" FROM "before" m WHERE m."unit" = c."unit" AND m."level" = b."level"), 0) AS "is_earlier"
	FROM "courses" c CROSS JOIN "before" b
	WHERE EXISTS (SELECT 1 FROM "unit_states" s WHERE s."course_id" = c."id")
		AND NOT EXISTS (SELECT 1 FROM "unit_states" s WHERE s."course_id" = c."id" AND s."unit" = b."unit")
), "at" AS (
	SELECT DISTINCT ON ("id", "level") * FROM "open" ORDER BY "id", "level", "is_earlier", "place"
), "moved" AS (
	UPDATE "courses" c SET "unit" = "at"."unit" FROM "at"
	WHERE "at"."id" = c."id" AND "at"."is_here"
		-- They may have chosen one of another level.
		AND NOT EXISTS (SELECT 1 FROM "open" o WHERE o."id" = c."id" AND o."unit" = o."chosen")
)
INSERT INTO "unit_states" ("course_id", "unit", "state")
SELECT c."id", a."unit", 'skipped' FROM "courses" c CROSS JOIN "added" a
LEFT JOIN "at" ON "at"."id" = c."id" AND "at"."level" = a."level"
WHERE EXISTS (SELECT 1 FROM "unit_states" s WHERE s."course_id" = c."id")
	AND (
		"at"."id" IS NULL
		OR a."next" <= "at"."place"
		OR EXISTS (
			SELECT 1 FROM "unit_states" s JOIN "before" b ON b."unit" = s."unit"
			WHERE s."course_id" = c."id" AND b."place" = a."next"
		)
	)
ON CONFLICT DO NOTHING;
