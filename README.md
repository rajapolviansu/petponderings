# Pet Ponderings 🐾

> A warm, all-in-one diary for every one of your pets: feeding, weight, health and important moments in a single view.

## What is this?

**Pet Ponderings** is a React + TypeScript app for tracking your pets' daily life, with species-specific features (lizard, cat, dog, parrot, snake, rat, hamster or other). Log care events (poop, shedding, calcium, vitamins, medication, and more species-specific flags), track weight/water/food/notes/images, invite co-caretakers, generate printable vet reports, and use it offline as a PWA.

## Technologies

- React 18 + TypeScript 5 + Vite 5 (PWA)
- Own backend (`server/`) — Fastify 5 + Drizzle ORM + Postgres, JWT in an httpOnly cookie, WebSocket realtime
- idb (IndexedDB) for local cache and offline outbox
- Vitest + Testing Library
- Docker + Nginx (production runtime)

## Local development

The app is fully self-hosted — the only backing service you need is our own backend (`server/`) with a local Postgres.

**1) Start the backend** — see [`server/README.md`](server/README.md) for full setup:

```bash
cd server
cp .env.example .env   # fill in DATABASE_URL and JWT_SECRET
npm install
npm run db:migrate
npm run dev            # http://localhost:3001
```

**2) Start the frontend:**

```bash
npm install
echo "VITE_API_URL=http://localhost:3001" > .env
npm run dev            # http://localhost:5173
```

Open the frontend at the exact address configured in the backend's `CORS_ORIGIN` (default `http://localhost:5173`) — `127.0.0.1` and `localhost` are different origins and the session cookie won't work across them.

Create an account from the app's login screen; `npm run db:migrate` never clears existing data.

## NPM scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Dev server (Vite) |
| `npm run build` | Typecheck + production build |
| `npm run preview` | Preview the production build locally |
| `npm test` | Vitest tests (mocked API client, no backend required) |
| `npm run test:watch` | Vitest in watch mode |

The backend's own tests run separately in `server/` — see [`server/README.md`](server/README.md).

## Database

The schema lives in [`server/src/db/schema.ts`](server/src/db/schema.ts) (Drizzle), derived from the original `supabase/migrations/*.sql` files, which are also still applied in order for reference.

## Migrating away from Supabase

The project has migrated from Supabase to its own Node.js backend; only the deploy step remains. Two known gaps: email delivery (invitations/password reset) isn't implemented yet, and offline image mutations are still disabled. Full phase-by-phase status: [`docs/SUPABASE_MIGRATION_PLAN.md`](docs/SUPABASE_MIGRATION_PLAN.md).

## Deployment

The root [`Dockerfile`](Dockerfile) builds the frontend (Vite + nginx, reverse-proxying `/api/*` to the backend) and [`server/Dockerfile`](server/Dockerfile) builds the backend. Both are meant to run as separate containers alongside Postgres.

Key points:
- `VITE_API_URL` is a **build argument** (inlined by Vite at build time), not a runtime env var — changing it requires a rebuild.
- Override `JWT_SECRET`, `POSTGRES_PASSWORD`, `COOKIE_SECURE=true`, and `CORS_ORIGIN` for production; keep `EXPOSE_PASSWORD_RESET_TOKEN=false`.
- Mount a persistent volume at `/app/uploads` on the backend — entry images are stored on disk.

See [`server/README.md`](server/README.md) for the backend's own Docker usage, migrations and health checks.

## License

This project is licensed under the [MIT License](LICENSE).
