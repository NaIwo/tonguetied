-- The path has more units now. Everybody stays at the unit they were at. Who was at the end of a level stays there, and what is new in it counts as left out.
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
), "added" ("level", "unit") AS (
	VALUES
		('A1', 'how-it-sounds'), ('A1', 'a-first-conversation'), ('A1', 'countries-and-languages'),
		('A1', 'work-and-school'), ('A1', 'this-is-me'), ('A1', 'right-now'), ('A1', 'weather'), ('A1', 'birthdays'),
		('A1', 'an-ordinary-week'), ('A1', 'a-place-to-stay'), ('A1', 'a-day-in-town'), ('A1', 'how-i-feel'),
		('A1', 'what-i-can'), ('A1', 'a-weekend-together'),
		('A2', 'have-you-ever'), ('A2', 'free-time'), ('A2', 'messages'), ('A2', 'catching-up'),
		('A2', 'describing-things'), ('A2', 'my-town'), ('A2', 'nature'), ('A2', 'a-guest-in-town'),
		('A2', 'cooking'), ('A2', 'guests'), ('A2', 'neighbours'), ('A2', 'customs'), ('A2', 'dinner-for-friends'),
		('A2', 'staying-well'), ('A2', 'bank-and-post'), ('A2', 'services'), ('A2', 'a-busy-day'),
		('A2', 'learning-a-language'), ('A2', 'rules'), ('A2', 'phone-and-apps'), ('A2', 'a-first-week-abroad'),
		('A2', 'renting'), ('A2', 'then-and-now'),
		('B1', 'old-friends'), ('B1', 'missing-word'), ('B1', 'a-life-story'), ('B1', 'an-evening-of-stories'),
		('B1', 'city-or-country'), ('B1', 'living-well'), ('B1', 'a-friend-asks'), ('B1', 'complaining'),
		('B1', 'misunderstandings'), ('B1', 'emergency'), ('B1', 'guesses'), ('B1', 'a-day-gone-wrong'),
		('B1', 'working-together'), ('B1', 'learning'), ('B1', 'offices'), ('B1', 'short-talk'),
		('B1', 'the-new-job'), ('B1', 'moving-house'), ('B1', 'money'), ('B1', 'online-life'), ('B1', 'a-new-start'),
		('B1', 'environment'), ('B1', 'history'), ('B1', 'other-customs'), ('B1', 'your-opinion'),
		('B1', 'a-letter-to-the-paper'), ('B1', 'books-and-films'), ('B1', 'a-night-out'), ('B1', 'crime-story'),
		('B1', 'a-story-of-your-own'),
		('B2', 'for-and-against'), ('B2', 'yes-but'), ('B2', 'emphasis'), ('B2', 'thinking-aloud'),
		('B2', 'the-debate'), ('B2', 'what-must-have-happened'), ('B2', 'generations'), ('B2', 'suspense'),
		('B2', 'characters'), ('B2', 'looking-back-together'), ('B2', 'art-and-taste'), ('B2', 'reading-fiction'),
		('B2', 'getting-the-joke'), ('B2', 'full-speed'), ('B2', 'a-culture-weekend'), ('B2', 'politics'),
		('B2', 'law-and-justice'), ('B2', 'home-and-away'), ('B2', 'settling-an-argument'),
		('B2', 'the-town-meeting'), ('B2', 'climate'), ('B2', 'body-and-mind'), ('B2', 'how-it-is-made'),
		('B2', 'lectures'), ('B2', 'science-for-everybody'), ('B2', 'working-life'), ('B2', 'applying'),
		('B2', 'negotiating'), ('B2', 'a-project-from-start-to-end'), ('B2', 'can-you-trust-it'), ('B2', 'adverts'),
		('B2', 'the-whole-picture'),
		('C1', 'in-plain-words'), ('C1', 'saying-it-with-effect'), ('C1', 'leading-a-discussion'),
		('C1', 'long-talks'), ('C1', 'your-talk'), ('C1', 'humour-and-irony'), ('C1', 'fact-and-opinion'),
		('C1', 'figures-of-speech'), ('C1', 'without-subtitles'), ('C1', 'what-was-meant'),
		('C1', 'how-people-talk'), ('C1', 'words-that-belong-together'), ('C1', 'false-friends'),
		('C1', 'official-style'), ('C1', 'one-message-three-readers'), ('C1', 'the-essay'), ('C1', 'under-fire'),
		('C1', 'right-and-wrong'), ('C1', 'the-interview'), ('C1', 'the-hearing'), ('C1', 'holding-together'),
		('C1', 'careful-claims'), ('C1', 'the-report'), ('C1', 'small-print'), ('C1', 'the-long-text'),
		('C1', 'honest-feedback'), ('C1', 'between-two-sides'), ('C1', 'reaching-agreement'),
		('C1', 'difficult-letters'), ('C1', 'peace-in-the-house'), ('C1', 'making-words'), ('C1', 'two-languages'),
		('C1', 'novels'), ('C1', 'your-evening'),
		('C2', 'the-right-word'), ('C2', 'fine-tuning'), ('C2', 'abstract-ideas'), ('C2', 'in-one-sentence'),
		('C2', 'to-the-letter'), ('C2', 'satire'), ('C2', 'understatement'), ('C2', 'allusions'),
		('C2', 'quick-replies'), ('C2', 'the-long-table'), ('C2', 'poetry'), ('C2', 'narrators'), ('C2', 'on-stage'),
		('C2', 'translating'), ('C2', 'literary-evening'), ('C2', 'older-language'), ('C2', 'new-words-and-slang'),
		('C2', 'law-and-power'), ('C2', 'switching'), ('C2', 'journey-through-the-language'),
		('C2', 'the-long-essay'), ('C2', 'taking-it-apart'), ('C2', 'speeches'), ('C2', 'hard-questions'),
		('C2', 'the-column'), ('C2', 'the-big-question'), ('C2', 'interpreting'), ('C2', 'in-the-chair'),
		('C2', 'high-stakes'), ('C2', 'explaining-a-culture'), ('C2', 'the-summit'), ('C2', 'a-few-words'),
		('C2', 'a-portrait'), ('C2', 'only-you'), ('C2', 'passing-it-on'), ('C2', 'your-book')
), "open" AS (
	SELECT c."id", b."unit", b."level" = c."level"::text AS "is_here", c."unit" IS NOT DISTINCT FROM b."unit" AS "is_chosen",
		b."place" < coalesce((SELECT m."place" FROM "before" m WHERE m."unit" = c."unit" AND m."level" = c."level"::text), 0) AS "is_earlier",
		b."place"
	FROM "courses" c CROSS JOIN "before" b
	WHERE EXISTS (SELECT 1 FROM "unit_states" s WHERE s."course_id" = c."id")
		AND NOT EXISTS (SELECT 1 FROM "unit_states" s WHERE s."course_id" = c."id" AND s."unit" = b."unit")
), "at" AS (
	SELECT DISTINCT ON ("id") "id", "unit" FROM "open"
	WHERE "is_here" OR "is_chosen"
	ORDER BY "id", "is_here", "is_earlier", "place"
), "moved" AS (
	UPDATE "courses" c SET "unit" = "at"."unit" FROM "at" WHERE "at"."id" = c."id"
)
INSERT INTO "unit_states" ("course_id", "unit", "state")
SELECT c."id", a."unit", 'skipped' FROM "courses" c JOIN "added" a ON a."level" = c."level"::text
WHERE EXISTS (SELECT 1 FROM "unit_states" s WHERE s."course_id" = c."id")
	AND NOT EXISTS (SELECT 1 FROM "open" o WHERE o."id" = c."id" AND o."is_here")
ON CONFLICT DO NOTHING;
