# Tonguetied

Learn a language in conversation with a teacher that remembers what you can and cannot do yet, read
texts in which every word can be tapped, and keep the words you need with spaced repetition that
works like Anki.

You need [Docker](https://docs.docker.com/get-docker/) and a Claude plan that includes
[Claude Code](https://code.claude.com/docs/en/overview).

```sh
docker compose up --build -d
```

Open <http://localhost:3000>, create an account and connect Claude there. The first account is the one
that can do it, so make it yours.

## Reading

Have a text written about anything, or bring your own: paste it, or open a PDF, photos of a page or a
text file. Longer PDFs need text that can be selected; up to 15 pages can be scans.

## Anki

Words go to Anki and back under _Words → ⋯ → Anki_, with their progress. When you import the file, tick
_Import any learning progress_. Cards that are in Anki already keep the progress they have there.

## Good to know

The app talks to Claude Code in its container, with your account and your limits. Do not open it to
people you would not share that account with. Ports, addresses and the database password are in
[.env.example](.env.example).
