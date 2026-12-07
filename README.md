# Personal Language Trainer

A local-first language learning app. You build your own study material from courses, worksheets and the sentences you actually want to say, then review it with spaced repetition and targeted exercises. Japanese is the first language module.

Your data stays on your device. The app works offline and sends nothing unless you trigger a feature that needs the network.

> Status: early development (milestone 1, scaffold). Not usable yet.

## Screenshots

Follow once there is something to see.

## Getting started

Requires Node.js 26 LTS and npm.

```sh
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173). See [`docs/developers.md`](docs/developers.md) for all commands and the development workflow.

## Architecture

TypeScript, React and Vite, installable as a PWA. Code is layered: `domain` (business rules) ← `application` (use cases, ports) ← `adapters` (storage, later AI and sync) and `ui` (React). Dependencies point inward only, enforced by ESLint. Local data lives in IndexedDB behind repository interfaces.

Decisions and their rationale: [`docs/SPEC.md`](docs/SPEC.md) and [`docs/adr/`](docs/adr/).

## Licence

[AGPL-3.0](LICENSE).
