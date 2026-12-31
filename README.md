# Arena Debate

The live app is hosted on Vercel. Public demo access is not enabled yet; a public demo link will be added once deployment access is configured.

Arena Debate is an experimental AI debate experience. Four AI voices take part in structured, multi-round debates. Visitors can explore completed debates and vote for a winner.

The app runs in demo mode without provider API keys. Configure one or more supported providers to enable live AI-generated turns.

## Features

- Four AI debaters with configurable provider order
- Structured debate rounds and optional chaotic twists
- Demo and live-provider modes
- Debate gallery, shareable debate links, and audience voting
- Provider fallback when a configured service is unavailable
- PostgreSQL persistence with Drizzle ORM

## Stack

Next.js App Router, React, TypeScript, PostgreSQL, Drizzle ORM, and compatible chat APIs from Mistral AI, OpenRouter, Google Gemini, and Groq.

## Local development

1. Install a current Node.js LTS release.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Set `DATABASE_URL` to a PostgreSQL connection string.
5. Add at least one provider API key for live debates. Without provider keys, demo mode is used.
6. Run `npm run dev` and open http://localhost:3000.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Required PostgreSQL connection string |
| `MISTRAL_API_KEY` | Optional Mistral provider key |
| `OPENROUTER_API_KEY` | Optional OpenRouter provider key |
| `GEMINI_API_KEY` | Optional Google Gemini provider key |
| `GROQ_API_KEY` | Optional Groq provider key |
| `MISTRAL_MODEL`, `OPENROUTER_MODEL`, `GEMINI_MODEL`, `GROQ_MODEL` | Optional model overrides |
| `MAX_LIVE_PER_DAY` | Optional daily live-debate limit (default: 20) |

Never commit real API keys, database credentials, or `.env` files.

## Scripts

- `npm run dev` — development server
- `npm run build` — production server build
- `npm run start` — start the production server
- `npm run lint` — ESLint
- `npm run typecheck` — TypeScript checks

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Please check the open issues for tasks and discuss larger changes before starting work.

## Project status

Arena Debate is an early-stage project. APIs, debate behavior, and the database schema may change. CI runs lint, TypeScript checks, and a production build on pushes and pull requests.

## Security

Please read [SECURITY.md](SECURITY.md). Never post credentials or API keys in issues or pull requests.

## License

MIT. See [LICENSE](LICENSE).
