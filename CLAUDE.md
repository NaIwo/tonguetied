# Tonguetied

A web app for learning languages. It is meant to be easy to self-host: `docker compose up --build`
has to be enough. Everything is in English: interface, addresses, code, comments and commits.

## Stack

SvelteKit 3 (Svelte 5 runes, adapter-node), TypeScript, Postgres 18, Drizzle ORM, Docker Compose.
Nothing has to be installed on the host except Docker. Lessons come from Claude Code in the app
container, run as `claude -p`; there are no API keys and no other providers.

| Task                  | Command                                                                     |
| --------------------- | --------------------------------------------------------------------------- |
| Run the app (:3000)   | `docker compose up --build`                                                 |
| Hot reload (:5173)    | `docker compose -f compose.dev.yaml up --build`                             |
| Sign in to Claude     | `docker compose exec app claude auth login`                                 |
| Tests                 | `docker compose -f compose.dev.yaml run --rm --build test`                  |
| Tests on phones       | `docker compose -f compose.dev.yaml run --rm --build phone`                 |
| Type check            | `docker compose -f compose.dev.yaml run --rm --build --no-deps test npm run check` |

After changing `src/lib/server/schema.ts`, run `npm run db:generate` in the dev container and commit
the new file in `drizzle/`. Never edit a migration that has been pushed. The app applies migrations
when it starts.

## Structure

- `src/lib/server/claude.ts` runs Claude Code and `jobs.ts` runs anything slow in the background.
  Neither knows about lessons.
- `learner.ts` holds what the app knows about a person: level, interests, skills, mistakes. Every
  way of learning reads and updates it there.
- `teacher/` is the first way of learning. Its prompts are in `prompts.ts`. A new one gets a folder
  next to it, a route in `(app)` and a line in `src/lib/modes.ts`, which can also give it a page in the settings.
- `reading/` is the second: texts that Claude writes or people import, kept in pages. `layout.ts` makes
  paragraphs and pages, `glosses.ts` finds the explained words in them, `writer.ts` has all the jobs.
  What the browser needs too is in `src/lib/reading.ts`; places in a text are offsets in the page's body.
- `words/` is the vocabulary of a course. `store.ts` is the only way in, so that no word is there twice
  (`keys.ts` says which words are the same); `writer.ts` has Claude propose and complete them;
  `schedule.ts` is our own FSRS-6 with Anki's steps, limits and rounding, tested against recordings of
  the real Anki; `import.ts` and `export.ts` move words and progress.
- `anki/` reads and writes Anki packages and knows nothing about words; `pdf/` takes the text out of
  PDFs. Files from people only come in through `uploads.ts` and are only read through an `isolate.ts`,
  in a process with little memory and time (`apart.ts`), as they can be made to use up both. Never
  change the fields or the names of the templates of the exported note type: Anki would stop updating
  the cards people have.
- The looks of the cards are in `src/lib/cards/`, one stylesheet each, used by the app and by Anki alike.
- `teacher/asides.ts` answers questions on the side of a lesson, which the lesson never hears about.
- `evals/` tries out the prompts: simulated learners take lessons and another Claude judges them.
  Run it after changing a prompt.
- Tests use `src/test/fake-claude.ts` in place of Claude Code.

## How we work

- Small commits straight to `master`, pushed right away. No pull requests.
- Every feature goes through two roles:
  1. The executor implements it, runs the tests and the type check, and tries it in a browser.
  2. Independent auditors, who did not write the code, review the running app: UX, UI and design
     (desktop and mobile, keyboard, screen reader), correctness and tests, security.
  The executor fixes confirmed findings before the feature counts as done.
- New logic comes with tests. Tests that touch the database run against the throwaway `test-db`.
- Accounts are a username and a password. No email.

## Design

The motif is a speech bubble: rounded shapes with one square corner. Dark only, like the
inside of a mouth: wine ground and surfaces, tongue coral as the single accent. Gabarito for headings,
Onest for text. Tokens live in `src/app.css`.
The teacher is a bubble with a face (`Face.svelte`), one for each character. In a lesson only the
learner's messages are bubbles; the teacher's text has the whole width, and what there is to learn
(examples, tables) sits on a card. Mistakes are put right inside the learner's own sentence.
The phone comes first: every page has to work at 320 px and with a thumb. Forms must work without
JavaScript. No flags for languages; a language introduces itself with a
greeting.

Copy is as short as it can be. No marketing lines, no explaining what the page already shows, no
announcing features that do not exist. A sentence stays only if someone would get stuck without it.
