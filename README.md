# 🐾 Pet Ponderings – A Diary for Every Pet

Pet Ponderings is a warm, all-in-one web app for following your pets' daily life: feeding, weight, health and important moments in a single view. It supports species-specific features (lizard, cat, dog, parrot, snake, rat, hamster or other).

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

### 🔄 Realtime Sync
- WebSocket realtime updates, so changes show up instantly across your open sessions and devices

### 📴 Offline Support (PWA)
- Full PWA support, installable on mobile and desktop
- IndexedDB cache and offline outbox that syncs when the connection returns
- Offline banner showing connection status
- Known gap: offline image mutations are still disabled (see [`docs/OFFLINE_SUPPORT.md`](docs/OFFLINE_SUPPORT.md))

### 🎯 User Features & Preferences
- Settings for language and time format
- Multi-language UI (i18n)
- Account deletion in settings (password re-check; permanently removes the account and its data)
- Privacy policy (FI/EN) on the registration form and in settings, with data copies available on request by email

### 🔒 Authentication & Security
- Registration and login with a JWT in an httpOnly cookie
- Password reset functionality
- Per-pet access control: users can only access their own pets
- Password-reset emails are delivered via Brevo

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

```mermaid
flowchart LR
    subgraph Client["🖥️ Client (browser / installed PWA)"]
        UI["React UI<br/>src/components"]
        API["apiClient.ts<br/>REST client"]
        RT["realtimeClient.ts<br/>WebSocket client"]
        IDB[("IndexedDB<br/>cache + offline outbox")]
        SW["Service worker<br/>push-sw.js"]
    end

    subgraph Edge["🌐 Frontend container"]
        NGINX["Nginx<br/>static files + /api/* proxy"]
    end

    subgraph Backend["⚙️ Backend container (Fastify 5)"]
        ROUTES["REST routes<br/>auth, pets, entries, images, push, food guide"]
        AUTHP["Auth + pet-access plugins<br/>JWT in httpOnly cookie"]
        WS["WebSocket rooms<br/>realtime updates"]
        JOB["Poop reminder job<br/>every 15 min"]
    end

    subgraph Data["🗄️ Data & storage"]
        PG[("PostgreSQL<br/>Drizzle ORM")]
        IMG[("Image storage<br/>local disk / Backblaze B2")]
    end

    subgraph Ext["☁️ External services"]
        BREVO["Brevo<br/>password-reset email"]
        PUSH["Web Push service"]
    end

    UI --> API
    UI <--> IDB
    UI --> RT
    API -- "REST /api/*" --> NGINX
    RT -- "WebSocket" --> NGINX
    NGINX --> ROUTES
    NGINX --> WS
    ROUTES --> AUTHP
    ROUTES --> PG
    ROUTES --> IMG
    ROUTES --> WS
    ROUTES --> BREVO
    JOB --> PG
    JOB --> PUSH
    PUSH -.-> SW

    classDef client fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    classDef edge fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef backend fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef data fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
    classDef ext fill:#fee2e2,stroke:#dc2626,color:#7f1d1d

    class UI,API,RT,IDB,SW client
    class NGINX edge
    class ROUTES,AUTHP,WS,JOB backend
    class PG,IMG data
    class BREVO,PUSH ext
```

**Color legend:** 🔵 client · 🟠 edge/proxy · 🟢 backend · 🟣 data & storage · 🔴 external services

The application is a frontend plus a single backend service with a Postgres database:

- **Frontend (`src/`)**: React PWA providing the user interface. Caches data in IndexedDB and queues changes in an outbox while offline.
- **Backend Service (`server/`)**: Fastify application providing REST API endpoints and WebSocket realtime updates. Handles authentication, authorization, image storage and email.
- **Database**: PostgreSQL, with the schema in [`server/src/db/schema.ts`](server/src/db/schema.ts) (Drizzle).
- **Background job**: a poop reminder job runs in the backend and sends Web Push notifications to subscribed devices.

Key architecture points:
- **Backend is the central hub**: the frontend talks only to the backend, via REST and WebSocket
- **Nginx proxies the API**: in production, the frontend container reverse-proxies `/api/*` to the backend
- **Offline-first client**: reads come from the local cache and writes are synced from the outbox when back online

## 💻 Local Development

Requires Node.js 20+, npm and Postgres 16 (Docker is the easiest way). Setup, environment variables, tests and troubleshooting are in [`docs/LOCAL_DEVELOPMENT.md`](docs/LOCAL_DEVELOPMENT.md); backend details are in [`server/README.md`](server/README.md).

## 🚀 Deployment

The root [`Dockerfile`](Dockerfile) builds the frontend (Vite + nginx, proxying `/api/*` to the backend) and [`server/Dockerfile`](server/Dockerfile) builds the backend. Run them as separate containers alongside Postgres.

- `VITE_API_URL` is a build argument, so changing it requires a rebuild.
- In production, override `JWT_SECRET`, `POSTGRES_PASSWORD`, `CORS_ORIGIN` and set `COOKIE_SECURE=true`. Password-reset emails require `BREVO_API_KEY` and a verified `EMAIL_FROM`. Keep `EXPOSE_PASSWORD_RESET_TOKEN=false`.
- Mount a persistent volume at `/app/uploads` on the backend, or use Backblaze B2 for images (see [`server/README.md`](server/README.md#storing-images-in-backblaze-b2)).

See [`server/README.md`](server/README.md) for migrations, health checks and the rest of the backend setup.

## 📝 Changelog

Notable changes are tracked in [`CHANGELOG.md`](CHANGELOG.md).

## 📄 License

This project is licensed under the [MIT License](LICENSE).
