<div align="center">

<img src="static/favicon.svg" width="72" alt="">

# Tonguetied

Lessons with a teacher, texts, recordings, exercises and flashcards for learning a language.<br>
A web app that runs on your own computer or server.

[![Docker](https://img.shields.io/badge/Docker_Compose-171515?style=flat-square&logo=docker&logoColor=f4634e)](#start-it)
[![Claude Code](https://img.shields.io/badge/Claude_Code-171515?style=flat-square&logo=claude&logoColor=f4634e)](https://code.claude.com/docs/en/overview)
[![SvelteKit](https://img.shields.io/badge/SvelteKit-171515?style=flat-square&logo=svelte&logoColor=f4634e)](https://svelte.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-171515?style=flat-square&logo=typescript&logoColor=f4634e)](https://www.typescriptlang.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-171515?style=flat-square&logo=postgresql&logoColor=f4634e)](https://www.postgresql.org)
[![MIT licence](https://img.shields.io/badge/Licence-MIT-f4634e?style=flat-square&labelColor=171515)](LICENSE)
[![Anki](https://img.shields.io/badge/Anki_import_and_export-171515?style=flat-square&logo=anki&logoColor=f4634e)](#anki)

<img src="docs/learn.png" width="860" alt="Three phones: a lesson in which a mistake is put right inside the sentence, a text with the word “enfrente” tapped and explained, and a flashcard.">

</div>

## What you can do

- **Have lessons.** You talk with a teacher about a topic, about what you like, or play a scene, such as
  ordering in a bar. Mistakes are put right inside your own sentence, with the reason below it.
  What you can do and what keeps going wrong shapes the next lessons.
- **Read.** Have a text written about anything, or bring a link, a PDF, photos of a page or a text of your own.
  Tap a word for what it means there, save it, or ask about the sentence. Any text can be read to you, word by
  word, a conversation with a voice for everybody.
- **Listen.** Short recordings with questions, missing words and dictation, at your speed.
- **Talk.** With a key for ElevenLabs you speak with the teacher instead of typing, without a tap in
  between, and can interrupt. With one for Azure you
  can say a word or a sentence and see which sounds were off.
- **Practise.** Fill gaps, find mistakes, build sentences and answer people. The exercises are made
  from your level, your words and your mistakes.
- **Keep words.** Flashcards with the same scheduling as Anki, and a way there and back.

<div align="center">
<img src="docs/read.png" width="860" alt="A text on a computer, read aloud: the sentence being read is lit up, and the words of the page with their meanings are beside it.">
</div>

A path of small topics from A1 to C2 says what could come next. You can leave it at any time, and
nothing is locked. Start the path again, or a language from zero, in the settings.

Learn English, French, German, Italian, Polish or Spanish, with explanations in any of the others.

<div align="center">
<img src="docs/practise.png" width="860" alt="Three phones: finding the mistake in a sentence, a recording with a question about it, and filling a gap.">
</div>

## Start it

You need [Docker](https://docs.docker.com/get-docker/) and a Claude plan that includes
[Claude Code](https://code.claude.com/docs/en/overview).

```sh
git clone https://github.com/NaIwo/tonguetied.git
cd tonguetied
docker compose up --build -d
```

Open <http://localhost:3000>, create an account and connect Claude there. The first account is the one
that can do it, so make it yours.

> [!IMPORTANT]
> Everybody with an account here uses your Claude account and its limits. Do not open the app to people
> you would not share that account with.

Ports, addresses and the database password are in [.env.example](.env.example).

## Voices and talking

Voices that run on your computer read words, texts and recordings aloud. The first build downloads them
(130 MB), and they need up to 500 MB of memory. On a small server, leave them out, and browsers read
aloud if they can:

```sh
docker compose up --build -d app
```

Two services can do more. Both are optional, and everybody adds a key of their own under
_Settings → Voice_ and pays for what they use:

| | For |
| --- | --- |
| [ElevenLabs](https://elevenlabs.io) | More natural voices, and talking in lessons |
| [Azure Speech](https://azure.microsoft.com/en-us/products/ai-foundry/tools/speech) | Checking pronunciation |

Keys are encrypted in the database. What reads them is in the volume `secret`, or `TONGUETIED_SECRET` in
`.env`. Without it they have to be entered again.

The built-in voices are [Supertonic 3](https://huggingface.co/Supertone/supertonic-3), under the
[OpenRAIL-M licence](voice/LICENSE-MODEL), which has rules for their use. If others use your server, they
have to be bound by these rules as well.

## Anki

Words go to Anki and back under _Words → ⋯ → Anki_, with their progress. When you import the file, tick
_Import any learning progress_. Cards that are in Anki already keep the progress they have there.

## Texts of your own

PDFs up to 15 pages can be scans. Longer ones need text that can be selected.

## Working on it

```sh
docker compose -f compose.dev.yaml up --build                       # hot reload, localhost:5173
docker compose -f compose.dev.yaml run --rm --build test            # tests
docker compose -f compose.dev.yaml run --rm --build phone           # tests on phones
```

How the code is put together is in [CLAUDE.md](CLAUDE.md).

## Licence

[MIT](LICENSE). The model of the built-in voices has [its own](voice/LICENSE-MODEL).
