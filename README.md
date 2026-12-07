# 🐾 Pet Ponderings – A Diary for Every Pet

Pet Ponderings is a warm, all-in-one web app for following your pets' daily life: feeding, weight, health and important moments in a single view. It supports species-specific features (lizard, cat, dog, parrot, snake, rat, hamster or other) and is made for households where several people care for the same animals.

## 🌟 Core Features

### 📓 Pet Diary & Care Events
- Log care events: poop, shedding, calcium, vitamins, medication and more species-specific flags
- Track weight, water, food, notes and images per entry
- Entry list with editing, filtering and image lightbox
- Poop reminder banner that nudges you when it has been too long
- Brumation statistics for species that need them

### 🐶 Pet Management
- Multiple pets per account, each with its own species-aware form
- Pet details with breed autocomplete
- Species-specific food guide

### 📊 Statistics & Vet Reports
- Stats view for weight and care-event trends
- Printable vet reports with the information a clinic needs

### 👨‍👩‍👧 Co-caretakers & Realtime Sync
- Invite co-caretakers and manage pet members
- WebSocket realtime updates, so changes show up instantly for everyone

### 📴 Offline Support (PWA)
- Full PWA support, installable on mobile and desktop
- IndexedDB cache and offline outbox that syncs when the connection returns
- Offline banner showing connection status
- Known gap: offline image mutations are still disabled (see [`docs/OFFLINE_SUPPORT.md`](docs/OFFLINE_SUPPORT.md))

### 🎯 User Features & Preferences
- Settings for language and time format
- Multi-language UI (i18n)

### 🔒 Authentication & Security
- Registration and login with a JWT in an httpOnly cookie
- Password reset functionality
- Per-pet access control for owners and co-caretakers
- Known gap: email delivery (invitations/password reset) isn't implemented yet

## 🛠️ Technologies Used

### Frontend
- React 18 with TypeScript 5
- Vite 5 for build tooling, with vite-plugin-pwa
- Tailwind CSS for styling
- idb (IndexedDB) for local cache and offline outbox
- Vitest + Testing Library for tests

### Backend (`server/`)
- Fastify 5 (Node.js) for API services
- Drizzle ORM for database access and migrations
- PostgreSQL for database
- JWT in an httpOnly cookie for authentication
- WebSocket for realtime updates
- Local disk or Backblaze B2 for image storage
- Brevo for email

### DevOps & Infrastructure
- Docker for containerization
- Nginx as the production frontend runtime and `/api/*` reverse proxy
- Coolify for the dev environment

## 📁 Project Structure

```
pet-ponderings/
├── src/                      # React frontend
│   ├── components/          # UI components (EntryForm, Stats, PetManager, ...)
│   ├── hooks/               # Custom React hooks
│   ├── i18n/                # Translations, language and time format
│   ├── offline/             # IndexedDB cache and offline outbox
│   ├── utils/               # Utility functions
│   ├── test/                # Test setup and API client mocks
│   ├── apiClient.ts         # REST API client
│   └── realtimeClient.ts    # WebSocket client
├── public/                   # Static assets and PWA icons
├── server/                   # Fastify backend API service
│   ├── src/
│   │   ├── routes/          # API endpoints
│   │   ├── plugins/         # Auth and pet-access plugins
│   │   ├── realtime/        # WebSocket rooms
│   │   ├── lib/             # Email, image storage, passwords, access helpers
│   │   └── db/              # Drizzle schema, client and migrations runner
│   ├── drizzle/             # SQL migrations
│   ├── test/                # Backend tests
│   └── Dockerfile
├── docs/                     # Documentation
├── Dockerfile                # Frontend (Vite build + nginx)
└── nginx.conf.template       # Nginx config for the frontend container
```

### Architecture Overview

The application is a frontend plus a single backend service with a Postgres database:

- **Frontend (`src/`)**: React PWA providing the user interface. Caches data in IndexedDB and queues changes in an outbox while offline.
- **Backend Service (`server/`)**: Fastify application providing REST API endpoints and WebSocket realtime updates. Handles authentication, authorization, image storage and email.
- **Database**: PostgreSQL, with the schema in [`server/src/db/schema.ts`](server/src/db/schema.ts) (Drizzle).

```mermaid
flowchart LR
    subgraph Client["Browser / installed PWA"]
        UI["React UI<br/>(src/components)"]
        API["apiClient.ts<br/>REST"]
        RT["realtimeClient.ts<br/>WebSocket"]
        Cache[("IndexedDB<br/>cache + outbox")]
        SW["Service worker<br/>(push-sw.js)"]
        UI --> API
        UI <--> Cache
        RT --> UI
    end

    subgraph Frontend["Frontend container"]
        Nginx["Nginx<br/>static files + /api/* proxy"]
    end

    subgraph Backend["Backend container (Fastify)"]
        Routes["REST routes<br/>auth, pets, entries, members, ..."]
        WS["WebSocket rooms<br/>(per pet)"]
        Job["Poop reminder job<br/>(every 15 min)"]
    end

    DB[("PostgreSQL")]
    Storage[("Image storage<br/>local disk or Backblaze B2")]
    Brevo["Brevo<br/>email"]
    Push["Web Push service"]

    API -->|"HTTPS + httpOnly JWT cookie"| Nginx
    RT -->|"WebSocket"| Nginx
    Nginx --> Routes
    Nginx --> WS
    Routes --> DB
    Routes --> Storage
    Routes --> Brevo
    Routes -->|"notify changes"| WS
    Job --> DB
    Job --> Push
    Push -.-> SW
```

#### How a change flows through the app

```mermaid
sequenceDiagram
    actor A as Caretaker A
    participant UI as React UI
    participant IDB as IndexedDB (cache + outbox)
    participant BE as Backend (Fastify)
    participant DB as PostgreSQL
    actor B as Co-caretaker B

    Note over A,B: Online
    A->>UI: Save a diary entry
    UI->>BE: POST /api/pets/:id/entries
    BE->>BE: Check login and pet access
    BE->>DB: Insert entry
    BE-->>UI: 201 Created
    UI->>IDB: Update cache
    BE-->>B: WebSocket: entries changed
    B->>BE: Refetch entries
    BE-->>B: Fresh data

    Note over A,B: Offline
    A->>UI: Save a diary entry
    UI->>IDB: Queue mutation in outbox, show from cache
    Note over UI: Connection returns
    UI->>BE: Flush outbox (entries and food guide)
    BE->>DB: Apply mutations
    BE-->>B: WebSocket: entries changed
```

Key architecture points:
- **Backend is the central hub**: the frontend talks only to the backend, via REST and WebSocket
- **Nginx proxies the API**: in production, the frontend container reverse-proxies `/api/*` to the backend
- **Offline-first client**: reads come from the local cache and writes are synced from the outbox when back online

## 💻 Local Development

The app is fully self-hosted — the only backing service you need is our own backend (`server/`) with a local Postgres. Everything runs on your own machine; you do **not** need access to the Coolify dev environment, Brevo or Backblaze to work locally.

**Prerequisites:** Node.js 20+ (matches the Docker images), npm, and either Docker or a locally installed Postgres 16.

**1) Start Postgres** — skip this if you already have one listening on `localhost:5432`:

```bash
docker run -d --name pet-ponderings-db -p 5432:5432 \
  -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=pet_ponderings \
  postgres:16-alpine
```

Later: `docker stop pet-ponderings-db` / `docker start pet-ponderings-db` (data is kept until the container is removed).

**2) Start the backend** — see [`server/README.md`](server/README.md) for full setup:

```bash
cd server
cp .env.example .env   # PowerShell: Copy-Item .env.example .env
npm install
npm run db:migrate
npm run dev            # http://localhost:3001
```

The defaults in `server/.env.example` work as-is with the Postgres above, apart from two things to adjust in `server/.env`:

- `JWT_SECRET` — replace the placeholder with any random string of at least 16 characters.
- `EXPOSE_PASSWORD_RESET_TOKEN=true` — the server refuses to start without `BREVO_API_KEY` unless this is `true`. Locally, set it to `true` so password-reset tokens are returned in the API response instead of emailed. Never enable it in production.

Leave `STORAGE_PROVIDER=local` (the default): uploaded images go to `server/uploads/`. `COOKIE_SECURE` must stay `false` over plain `http://localhost`.

If your database is not the one above, change `DATABASE_URL` — it must point to a host reachable from your machine, not a Docker-internal name from a deployed environment (see [`server/README.md`](server/README.md#reaching-the-database-database_url)).

**3) Start the frontend** (in a second terminal, from the repository root):

```bash
npm install
echo "VITE_API_URL=http://localhost:3001" > .env   # or: cp .env.example .env
npm run dev            # http://localhost:5173
```

Open the frontend at the exact address configured in the backend's `CORS_ORIGIN` (default `http://localhost:5173`) — `127.0.0.1` and `localhost` are different origins and the session cookie won't work across them. If you change the frontend port, update `CORS_ORIGIN` in `server/.env` and restart the backend.

Create an account from the app's login screen; `npm run db:migrate` never clears existing data. Re-run `npm run db:migrate` in `server/` after pulling changes that add files under `server/drizzle/`.

**Before opening a PR:**

```bash
npm test && npm run build          # frontend: mocked API client, no backend needed
cd server && npm test              # backend: needs Postgres; uses/creates its own pet_ponderings_test database
```

The backend tests never touch your development database — they use `pet_ponderings_test` (override with `TEST_DATABASE_URL`) and the Postgres user needs permission to create databases (the `postgres` user above does).

### Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| Backend exits immediately mentioning `BREVO_API_KEY` | Set `EXPOSE_PASSWORD_RESET_TOKEN=true` in `server/.env` |
| `ECONNREFUSED` on port 5432 | Postgres isn't running (`docker start pet-ponderings-db`) |
| Login succeeds but you're immediately logged out, or CORS errors | Frontend opened on a different origin than `CORS_ORIGIN` (e.g. `127.0.0.1`), or `COOKIE_SECURE=true` over http |
| Frontend calls hit the wrong server | `VITE_API_URL` in the root `.env` — restart `npm run dev` after changing it |

### NPM Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Dev server (Vite) |
| `npm run build` | Typecheck + production build |
| `npm run preview` | Preview the production build locally |
| `npm test` | Vitest tests (mocked API client, no backend required) |
| `npm run test:watch` | Vitest in watch mode |

The backend's own tests run separately in `server/` — see [`server/README.md`](server/README.md).

## 🚀 Deployment

The root [`Dockerfile`](Dockerfile) builds the frontend (Vite + nginx, reverse-proxying `/api/*` to the backend) and [`server/Dockerfile`](server/Dockerfile) builds the backend. Both are meant to run as separate containers alongside Postgres.

Key points:
- `VITE_API_URL` is a **build argument** (inlined by Vite at build time), not a runtime env var — changing it requires a rebuild.
- Override `JWT_SECRET`, `POSTGRES_PASSWORD`, `COOKIE_SECURE=true`, and `CORS_ORIGIN` for production; keep `EXPOSE_PASSWORD_RESET_TOKEN=false`.
- Dev environment (Coolify): frontend at `https://frontend-dev-pets.busydays.fi`, backend at `https://backend-dev-pets.busydays.fi`. Backend: `CORS_ORIGIN=https://frontend-dev-pets.busydays.fi`. Frontend: `BACKEND_URL=https://backend-dev-pets.busydays.fi` and `BACKEND_HOST=backend-dev-pets.busydays.fi`.
- Mount a persistent volume at `/app/uploads` on the backend — entry images are stored on disk by default. Set `STORAGE_PROVIDER=b2` (plus the `B2_*` vars) instead to store them in a Backblaze B2 bucket and skip the volume; see [`server/README.md`](server/README.md#storing-images-in-backblaze-b2).

See [`server/README.md`](server/README.md) for the backend's own Docker usage, migrations and health checks.

## 📝 Changelog

Notable changes are tracked in [`CHANGELOG.md`](CHANGELOG.md).

## 📄 License

This project is licensed under the [MIT License](LICENSE).
