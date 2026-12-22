# Tonguetied

Learn a language in conversation with a teacher that remembers what you can and cannot do yet.

You need [Docker](https://docs.docker.com/get-docker/) and a Claude plan that includes
[Claude Code](https://code.claude.com/docs/en/overview).

```sh
docker compose up --build -d
docker compose exec app claude auth login
```

Then open <http://localhost:3000>.

The app talks to Claude Code in its container, with your account and your limits. Do not open it to
people you would not share that account with. Ports, addresses and the database password are in
[.env.example](.env.example).
