# Synq — Find your people, not your audience

An AI-assisted social network for discovering people through shared interests, posts, communities, and conversation assistance.

## Stack

React, TypeScript, Vite, Express, Passport, PostgreSQL, Drizzle ORM and self-hosted Ollama embeddings (optional Gemini for other writing features). The Node server serves both the client and API.

## Local development

Use Node.js 22, npm and PostgreSQL 16 (or another supported PostgreSQL version with gen_random_uuid).

```bash
git clone https://github.com/adamfutur/synq.git
cd synq
npm ci
docker compose up -d --wait
export DATABASE_URL=postgresql://synq:local-dev-only@localhost:5432/synq
export SESSION_SECRET="$(openssl rand -hex 32)"
# Optional: export GEMINI_API_KEY=... (not needed for matching)
npm run db:migrate
npm run dev
```

Open http://localhost:5000. The Docker password is for loopback-only development, never production. Environment variables are read from the process; .env.example is a reference, not automatically loaded by npm scripts.

The database starts empty: register real accounts. For a disposable demo with sample profiles, run `SYNQ_STORAGE=memory npm run dev` instead. The demo loses data on restart, is forbidden in production, and its seed profiles are not login accounts.

## Database and migrations

- PostgreSQL is required unless explicitly running the memory demo. App startup checks that the database tables and session table exist.
- Apply versioned SQL using `npm run db:migrate`. Applied migration checksums are recorded and concurrent migration runs are serialized. Never edit a previously applied migration.
- The initial migration is for an **empty database**. If you previously used drizzle-kit push or have an existing schema, back up and reconcile it separately; do not run the baseline blindly.
- Existing in-memory data is not automatically copied to PostgreSQL. If an existing server is still running and holds real data, export it before stopping it.
- Update both shared/schema.ts and add a new numbered SQL migration for subsequent changes.
- Likes, comments and membership counters are updated transactionally. Duplicate user accounts, likes, directed matches and memberships are constrained at the database level. Production sessions live in PostgreSQL.
- The starter database is empty; create communities using a future admin/seed workflow, or use the explicit memory demo to explore the UI.

## Testing

```bash
npm test
npm run check
npm run build
```

The PostgreSQL integration test is skipped without TEST_DATABASE_URL. Point it only at a separate disposable database: it applies migrations and creates test records. GitHub Actions provisions a temporary PostgreSQL service for the integration suite.

## Production

Build with `npm ci && npm run build`. Export DATABASE_URL, SESSION_SECRET, and optionally GEMINI_API_KEY; apply migrations in a release step and start with `npm start`. Serve through HTTPS and configure TRUST_PROXY=1 only when using one trusted reverse proxy. Keep SESSION_SECRET stable between restarts and use a managed database with backups. Static-only hosting is not sufficient.

## Project structure

- client/src — React pages, UI components, hooks
- server — API routes, authentication, AI services and storage implementations
- shared/schema.ts — shared database and validation schemas
- migrations — versioned PostgreSQL SQL
- .github/workflows — automated checks

## Remaining work

Distributed AI limits, indexed/vector candidate retrieval, pagination, privacy and safety controls, reporting/blocking, connection lifecycle, database operational monitoring, and broader UI/integration testing. Interest compatibility is an overlap score, not a validated prediction of relationship outcomes.

## Matching

Apply migration 0003 before running this version. Local discovery uses normalized exact interests, Unicode word tokens, simple plural normalization and curated topic overlap. For real semantic AI matching, Synq uses a self-hosted Ollama model. No Gemini key, external inference API or GPU is required. Users opt in to semantic matching on AI Discovery; only consenting profiles' listed interests are embedded. No names, bios, emails or messages are passed to the model. Cached vectors expire in 30 minutes and are held only in process memory.

### Start free local embeddings

```bash
docker compose --profile ai up -d --wait
docker compose exec ollama ollama pull all-minilm:22m
export OLLAMA_URL=http://127.0.0.1:11434
export OLLAMA_EMBED_MODEL=all-minilm:22m
npm run test:embeddings
npm run db:migrate
npm run dev
```

The default All-MiniLM model download is about 46 MB and is primarily suited to English. For multilingual French/Arabic/English discovery, pull `embeddinggemma:300m` (about 622 MB) instead and set `OLLAMA_EMBED_MODEL=embeddinggemma:300m` before starting the server. Models are downloaded once, then run locally. Long text may be truncated by the model's context window. The smoke test makes real local embedding calls; regular CI uses a mocked provider.

For production deploy the Ollama service alongside the Node server, keep port 11434 private, disable cloud features (`OLLAMA_NO_CLOUD=1`) and provision sufficient CPU/RAM. Point OLLAMA_URL at that private service. A static-only or serverless host that cannot run the model will use local NLP fallback until a reachable self-hosted model is configured. Do not expose Ollama publicly. Other optional features such as AI message/post writing may still require Gemini; those are not part of matching.

The AI rank uses 70% cosine similarity and 30% local interest score. It compares up to 30 newly selected candidate profiles per request, including exploration candidates with different wording; cached eligible profiles can also be considered. There is at most one embedding batch per request, up to 10 batches/minute per process, a per-account minute cooldown, and two concurrent batches. A 2,000-entry cache avoids recomputing unchanged text. Invalid/unavailable vectors fall back to local NLP. Scores and thresholds are heuristic, not validated predictions of compatibility. Candidate retrieval still scans users, and persistent vector search, model evaluation and distributed limits are follow-ups.

## Connections and messaging

Apply migration 0002 before starting this release. Connection requests require recipient acceptance before either user can send new messages. The existing legacy matches table is not treated as consent, and historical messages are retained but hidden in the UI until the participants connect. Blocking prevents new connection requests and messages in either direction; each party may independently unblock only their own block. Blocking is scoped to discovery and direct messaging, not public posts/comments. Read receipts are recipient-only, and the chat UI refreshes every five seconds rather than using WebSockets. Optional AI message assistance requires an explicit action and confirmation. Reporting, comprehensive feed blocking, distributed abuse limits, and push notifications remain future work.
