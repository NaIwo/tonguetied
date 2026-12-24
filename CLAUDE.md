# Tonguetied

A web app for learning languages. It is meant to be easy to self-host: `docker compose up --build`
has to be enough. Everything is in English: interface, addresses, code, comments and commits.

## Stack

SvelteKit 3 (Svelte 5 runes, adapter-node), TypeScript, Postgres 18, Drizzle ORM, Docker Compose.
Nothing has to be installed on the host except Docker. Lessons come from Claude Code in the app
container, run as `claude -p`. The only other providers are ElevenLabs, for
natural voices and for talking, and Azure, for judging pronunciation: both are optional, everybody uses
their own key, and the app has to be whole without them.

| Task                  | Command                                                                     |
| --------------------- | --------------------------------------------------------------------------- |
| Run the app (:3000)   | `docker compose up --build`                                                 |
| Hot reload (:5173)    | `docker compose -f compose.dev.yaml up --build`                             |
| Tests                 | `docker compose -f compose.dev.yaml run --rm --build test`                  |
| Tests on phones       | `docker compose -f compose.dev.yaml run --rm --build phone`                 |
| Type check            | `docker compose -f compose.dev.yaml run --rm --build --no-deps test npm run check` |

After changing `src/lib/server/schema.ts`, run `npm run db:generate` in the dev container and commit
the new file in `drizzle/`. Never edit a migration that has been pushed. The app applies migrations
when it starts.

## Structure

- `src/lib/server/claude.ts` runs Claude Code and `jobs.ts` runs anything slow in the background.
  Neither knows about lessons. `claude-login.ts` signs Claude Code in from `/settings/claude`; only
  the first account may do it, as everybody uses the same Claude.
- The places of the app are in `src/lib/modes.ts`: Today, Talk, Practice, Listen, Read and Words, which are
  the tabs of a phone, and with `onlyWide` Path, Progress and Settings, which Today links to there. Today
  (`/today`) is home and only shows what to do next; what belongs to a place stays under its address.
- Every place is built alike: on top the one thing to do next (`Next.svelte`), then what else there is to choose
  (`Choice.svelte`), then what they have begun (`Kept.svelte`). It is a layout, `(place)/+layout`, so that the
  question before something is made (`Sheet.svelte`, how long, how hard, what about) opens over it, with an
  address of its own, also without JavaScript.
- `works.ts` is for what Claude makes while people do something else: a round, a recording, a text. It keeps
  how long that took (`timeFor` tells the next one), why it failed and whether anybody has seen it. `server/begun.ts`
  is the one way to ask what somebody has begun or asked for, whatever the place; `News.svelte` shows what is
  being made and what is ready, `Wait.svelte` is a page of which there is nothing yet. Nothing is made about a
  topic while there is something about it that is not done: ask `waitingFor` first. Load pages again only
  through `refresh.ts`.
- `server/meanwhile.ts` has the curiosities to read while waiting, `Meanwhile.svelte` shows them. A request that
  nobody waits for has `isAhead` and lets the others go first; `belongsTo` says with what it ends.
- `src/lib/path.ts` is the learning path, with a file for every level in `src/lib/path/`: chapters of topics (units),
  each with a goal, can-dos, words and the grammar of every language, the last one of a chapter a review. Never
  change the id of a unit or the order or meaning of its can-dos. New units before others need a migration that
  leaves people where they are, such as `0033_longer_path.sql`. `CHECKPOINTS` say what a level is good for,
  `server/road.ts` and `road.ts` draw it all as a road.
- `server/path.ts` knows where somebody is on the path and is the only way in. Texts, rounds, clips and the
  lessons begun from a unit carry its id; what somebody has shown goes to `recordEvidence`. A unit is over once
  all of it is shown, or when they say so (`/path`), and then what was prepared for it is dropped. Its five steps
  are learning, talking, practising, listening and reading (`steps.ts`); `server/ways.ts` says which are done and what comes
  next, for Today and for the end of everything (`nextStep`, `Onward.svelte`): the open step
  of the topic is the main button everywhere, words come after it, and nobody is sent back while a step is open. A talk only counts once it is ended
  or long enough. Prompts that have ideas take `pathFor`, which is empty for people who do not follow the path.
  Nothing is ever locked, and no level changes by itself.
- `learn/` is the first step of every topic, the guided lesson at `/learn/[unit]`, which is no place of its own: a few
  phrases, the rule, a short talk made of them, each shown first and asked about right after that, and only about what
  was shown. There is one for each topic of a course, in `guides`; its questions are a round with a `guideId`, and their
  `stage` is the part they belong to. `script.ts` reads what Claude writes and drops every question about something
  that was not shown. `taught.ts` tells everything else what they have been shown (`taughtIn`, `listTaught`). Whoever
  has gone past it is never sent back, and whoever has only looked into a talk is (`nextIn`). `explainRules` says how
  a rule is explained, wherever that is, `explaining.ts` how its parts are called, and `translationRules` how something is put
  into their language.
- Talk has two ways: the guided talk about their topic, which uses the phrases they were shown one at a time
  (`guidedRules` in `teacher/prompts.ts`), and "Just talk", without a lesson and without a plan.
- `knownSoFar` in `server/path.ts` says what a beginner has had: the topics behind them and the one they are on, with the phrases
  of each (`path/words.ts`, for the first two chapters in every language). Where there was a guided lesson, only what it has
  shown counts, word by word, and the rest is handed over as not seen yet. Nobody is asked for anything else: `practice/shown.ts`
  drops an exercise with a word they have never seen, `phraseExercises` in `own.ts` fills up the round, and what is new in a
  text or a recording stands before it with its meaning (`NewHere.svelte`). `server/beginner.ts` makes rules of it
  for whoever writes: nothing beyond that, natural before simple. Lengths follow it in code, never only in a prompt.
  It is null after A1 and for people who do not follow the path.
- `/settings/start-over` begins the path again (`startPathAgain`), or a language from zero (`startFromZero`).
  `belongings.ts` says before that what would go. `server/progress.ts` counts for `/progress`, and only what is sure.
- `clean-up.ts` drops what nobody can use any more, at the start and once a day; `delete.ts` is for what
  people delete themselves. Everything of theirs hangs on `users` or `courses` with a cascade. What Claude
  writes for it is ended first (`endClaude`), as Claude Code keeps files of its own.
- Change settings through `changeSettings` (`learner.ts`): it drops what was prepared with the old ones,
  and nothing when all stays the same. Put what makes something new and costs something into `onlyOnce`.
- What has to be chosen before the first lesson is in `src/lib/choices.ts`. `requireLearner` sends
  people there, one question at a time, and the same pages are in the settings.
- `learner.ts` holds what the app knows about a person: level, interests, skills, mistakes. Every
  way of learning reads and updates it there.
- `teacher/` is the first way of learning. Its prompts are in `prompts.ts`. A new one gets a folder
  next to it, a route in `(app)` and a line in `src/lib/modes.ts`.
- `teacher/topics.ts` says what a talk can be about: a unit, their own words, a text or a recording they have just
  finished (`TalkAbout.svelte`), a scene or a chat. The scenes are ours, in `src/lib/scenes.ts`. A lesson that was
  only left goes on later; `isEnded` tells it from one that they have ended.
- `reading/` is the second: texts that Claude writes or people import, kept in pages. `layout.ts` makes
  paragraphs and pages, `glosses.ts` finds the explained words in them, `writer.ts` has all the jobs.
  What the browser needs too is in `src/lib/reading.ts`; places in a text are offsets in the page's body.
  `known.ts` finds the learner's words on a page: the better one is known, the less it stands out.
- The first texts are looked over once more before anybody sees them (`second-look.ts`), and all their words are explained.
- The shelves of Read have covers from `reading/ideas.ts`, and ours (`covers.ts`, `drawings.ts`) while there are none.
  `reading/start.ts` has a text written, wherever that is asked for; `usual.ts` remembers how long and how hard.
  `server/web/` is the only way to open a page from a link that people paste: only public addresses, each
  redirect checked again, with limits of time and size.
- A text that is read aloud lights up word by word (`Following.svelte`). ElevenLabs tells when each word is said,
  for the other voices `timing.ts` works it out from the sound. The times are kept with the sound and go to the
  browser as `X-Words`. `sentences.ts` knows where a sentence ends.
- `src/lib/speakers.ts` finds who says what ("Ana: Hola.") and gives each of two people a side; `.turn` in
  `app.css` shows it, in texts and in transcripts.
- `words/` is the vocabulary of a course. `store.ts` is the only way in, so that no word is there twice
  (`keys.ts` says which words are the same); `writer.ts` has Claude propose and complete them; `alphabets.ts`
  puts right letters of another alphabet that only look the same; `schedule.ts` is our own FSRS-6 with Anki's
  steps, limits and rounding, tested against recordings of the real Anki; `import.ts` and `export.ts` move words
  and progress.
- `anki/` reads and writes Anki packages and knows nothing about words; `pdf/` takes the text out of
  PDFs. Files from people only come in through `uploads.ts` and are only read through an `isolate.ts`,
  in a process with little memory and time (`apart.ts`), as they can be made to use up both. Never
  change the fields or the names of the templates of the exported note type: Anki would stop updating
  the cards people have.
- `voice/` is a service of its own that turns a line into an MP3 (Supertonic 3 with sherpa-onnx), without a
  network and without a published port. `server/voice/` asks it for lines, one at a time and what was
  tapped last first, and keeps the sounds in the database; the app has to work when it is missing, slow or
  broken. `/voice/[language]/[voice]?text=` has the sound of a line. `voice.svelte.ts` is the one player
  of the app, `Speak.svelte` the button for a text. Speed is a matter of playing, never of a second sound.
  Change `MODEL` in `server/voice/voice.ts` with anything that changes how lines sound. The built-in voices swallow
  very short sentences and numbers, so they get a line in parts (`parts.ts`) and with its numbers in words
  (`numbers.ts`). `Dock.svelte` is the player at the bottom, for texts and recordings.
- `server/tones.ts`: for voices that can act (`takesTones`) Claude writes how something is said along with the
  words. Nobody ever sees that.
- `server/voice/voice.ts` decides who reads: ElevenLabs for people with a key (`natural.ts`), the service
  (`local.ts`) for everybody else and whenever that fails. `elevenlabs.ts` is the only file that talks to
  ElevenLabs. Whatever costs something goes through `reserve` in `costs.ts` first, is only bought when
  somebody asks for it, never twice and never again by itself. `cast.ts` picks voices from the account;
  never write down ids of voices or models elsewhere. The settings are `/settings/listening`.
- Nobody reads with the accent of another language unless it was `picked` by hand; for a role without a voice this
  computer reads. `voice/library.ts` offers a few of the ElevenLabs library: only what somebody was shown can be heard
  (through `fetchSound` of `server/web/`, without the key) or added, and only by a tap.
- `server/secrets.ts` encrypts what people entrust to us; the key for it is not in the database. A secret
  never goes to the browser, into an address or a log, and one that cannot be read counts as not there.
- `server/ear/judge.ts` decides who listens to how somebody says something, and is the only way in: nobody
  by default, then pronunciation shows up nowhere (`canJudge`). `azure.ts` is the only file that talks to
  Azure. Scores never leave it, only `fine`, `unsure` and `off`, as an invented mistake is worse than one
  that is missed. A recording comes from `recorder.ts` as a WAV, is judged and forgotten, never kept.
- `ear/mix-ups.ts` and `rivals.ts` know what a word turns into when a sound of it is wrong ("cli" for "gli"), so that
  the judge can choose between them: asked only for the right one, it lets the wrong one pass.
- "Say it" (`SayIt.svelte`) opens the one sheet of the app for that (`say.svelte.ts`, `SaySheet.svelte`);
  `Pronounce.svelte` is what is in it and in the exercise `aloud`. No scores, only what was surely off, and
  "I said it right" always wins. `rememberSaid` in `learner.ts` keeps those words until they stay right;
  `practice/aloud.ts` makes the exercises without Claude, and `aloudDue` tells Today. `ear/pairs.ts` has words
  that differ in one sound. `quiet.ts` is "Can't talk now". A judge that does not answer is never a mistake.
- The looks of the cards are in `src/lib/cards/`, one stylesheet each, used by the app and by Anki alike.
- `src/lib/exercises/` says what an exercise is and whether an answer is right (`check.ts`, `compare.ts`),
  without Claude and the same in the browser and on the server. `spelling.ts` and `numbers.ts` know what says
  the same in every language; a right answer called wrong is worse than the other way round, so where nobody can
  tell it is `close`. `order.ts` knows where words can stand in Polish. `checked` keeps what came of an answer.
  `practice/` has rounds of them: `rounds.ts` is the only way to the tables, `writer.ts` has Claude write them,
  `written.ts` drops what does not add up, and `own.ts` makes the first few from words and mistakes, so that
  nobody has to wait. `components/exercises/` shows one exercise, whatever its kind and wherever it is.
- `listening/` has recordings with exercises, played while the rest is still being written. They always go in three
  steps: listen, answer, once more with the text. `plan.ts` says
  how long and how many, `script.ts` reads the answer, drops what does not hold together and makes up for
  missing exercises from the script. Keep what is asked for before the first line simple: Claude would
  think for a minute first. What is said goes to the browser only once it may be read; until then lines are
  heard by number.
  The first ones are two people with a few lines, written by the better model, with fewer and easier questions.
- `web: true` in a request to `claude.ts` lets Claude search the web and nothing else, never open pages, as that
  would reach the owner's network. `WEB_RULES` says when; `sources.ts` picks the links from what was found.
- `server/answers.ts` keeps what Claude has answered, so that the same is not asked twice: `askOnce` for a
  whole request, `inTurn` with `recall` and `remember` for the rest. Answers belong to a course and are never
  shared, as one that comes at once tells what others have asked. With `from`, one that has something of a
  text or a lesson goes when that is deleted. What has to be new every time never goes
  through it. `dictionary.ts` decides what a word is known to mean: anywhere once two answers agree, never
  again after another meaning, and otherwise only in the same sentence.
- Talking needs no taps: `conversation.svelte.ts` keeps the microphone open and stops the teacher when somebody
  cuts in. `turns.ts` tells from the sound alone whose turn it is, `teacher/said.ts` from the words whether they
  are done, `cut-off.ts` what they have not heard. `?aloud` in the address says that a lesson is spoken, and
  whatever leads there calls `talk.begin()` right in the tap, or the browser neither plays nor hears anything.
  For loud places they can tap instead (`TapDock.svelte`).
- `teacher/talk.ts` is what becomes of it: a recording becomes a message like any other. `voice/hearing.ts`
  writes it down and keeps the text for a while by the id the browser gave the take, so that nothing is paid or
  answered twice; the recording is never stored. `talk.svelte.ts` keeps what did not arrive with its lesson, and
  nothing else is said there until it is sent or deleted; `tape.svelte.ts` reads replies out. A line that costs
  something is bought just before it is heard, never earlier. `aloud` in `speech.ts` leaves out what is only for
  the eyes and gives each language its voice: what is bold is in the learned one.
- What counts in a talk is the time from the end of what they say to the first sound. So `turns.ts` looks after a
  third of a second, `atOnceNote` keeps Claude from thinking (no option does that) and asks for a short first
  sentence, `mayComeAgain` keeps a second Claude Code ready for the same place in the session (`places`), and lines
  that are `isLive` are read by the fast model and heard while they are made (`voice/flow.ts`); Safari gets them whole.
  Laughs, coughs and hums are no words: `withoutNoise` in `said.ts` takes them out before anything is compared.
- How much is corrected (`src/lib/corrections.ts`) and that somebody talks changes from message to message,
  so `notesFor` puts it with the message: a changed system prompt would lose the cache of the session.
  Mistakes held back until the end are kept with `isHeld` and shown once the lesson is over.
- `teacher/asides.ts` answers questions on the side of a lesson, which the lesson never hears about.
- A page can be used before its script is there. `early.ts` keeps what was picked or written by then.
- `evals/` tries out the prompts: in `run.ts` simulated learners take lessons and another Claude judges them,
  `learn.ts` has guided lessons written, judged side by side and talked about, `talk.ts` tries what is said aloud, `short.ts` compares versions of the prompts for greetings, ideas, words
  and texts, `practice.ts` and `listening.ts` judge exercises, `scenes.ts` plays scenes and `tones.ts` shows how
  voices are told to speak. `ear.ts` has Azure hear recordings of words said well and badly. Run the one that
  fits after changing a prompt.
  `short.ts` and `listening.ts` also count the words that a beginner has never had; `--cases=` picks whom to try.
- Tests use `src/test/fake-claude.ts` in place of Claude Code and `src/test/fake-voice.ts` and
  `fake-elevenlabs.ts` in place of the voices. `fake-azure.ts` listens in place of Azure. Never call the
  real ones in a test.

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

The motif is a speech bubble: rounded shapes with one square corner. Dark only: almost black, bone
for text and for what matters most on a page, and one coral, kept for what to press. Strong contrasts,
no tinted greys, no second accent. Gabarito for headings, Onest for text. Tokens and everything that
looks the same everywhere (buttons, chips, panels, rows, fields) live in `src/app.css`; a page only
styles what it alone has.
Every page is a `Page`: a title, the way back when it is below another one, and at most one main button
at the top right. What is needed now and then goes into a `Menu` behind three dots, and there are no dots without
something behind them; in a place it has the settings for just that place, with their values. Lists are `.rows`,
forms sit on a `.panel`. A text to read is dark on paper, the only light surface of that size. The menu
is at the bottom on a phone and at the side on a computer; pages for one thing at a time (`FULL_SCREEN`
in `modes.ts`) hide it on a phone. The teacher is a bubble with a face (`Face.svelte`), one for each
character. In a lesson only the learner's messages are bubbles; the teacher's text has the whole width,
and what there is to learn (examples, tables) sits on a card. Mistakes are put right inside the
learner's own sentence. The phone comes first: every page has to work at 320 px and with a thumb. Forms
must work without JavaScript. No flags for languages; a language introduces itself with a greeting.

Choices save themselves (`saves` on a `Form`), and without JavaScript there is a button for them. Text
and numbers have a form of their own with a `Save`, which is quiet until there is something to save, so
that no page has two coral buttons at rest. The voices of `voice/` are called "Built-in", and
`/settings/listening` has to say that a machine makes the voices, as their licence asks for it.

Copy is as short as it can be. No marketing lines, no explaining what the page already shows, no
announcing features that do not exist. A sentence stays only if someone would get stuck without it.
