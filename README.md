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

## Listening

Words, examples and passages can be read aloud, by voices that run on your computer. The first build
downloads them (130 MB). They need up to 500 MB of memory; on a small server `docker compose up --build -d app`
leaves them out, and browsers read aloud if they can. The voices are
[Supertonic 3](https://huggingface.co/Supertone/supertonic-3), under the
[OpenRAIL-M licence](voice/LICENSE-MODEL), which has rules for their use. If others use your server, they have to be bound by these rules as well.

With a key for [ElevenLabs](https://elevenlabs.io), entered under _Settings → Voice_, people get more
natural voices. With one for [Azure](https://learn.microsoft.com/azure/ai-services/speech-service/),
entered there as well, it judges their pronunciation. Everybody uses and pays for their own. Keys are encrypted in the database; what reads them is
in the volume `secret`, or `TONGUETIED_SECRET` in `.env`. Without it they have to be entered again.

## Anki

Words go to Anki and back under _Words → ⋯ → Anki_, with their progress. When you import the file, tick
_Import any learning progress_. Cards that are in Anki already keep the progress they have there.

## Good to know

The app talks to Claude Code in its container, with your account and your limits. Do not open it to
people you would not share that account with. Ports, addresses and the database password are in
[.env.example](.env.example).
