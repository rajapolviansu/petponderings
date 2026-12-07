# 🐾 Pet Ponderings – A Diary for Every Pet

Pet Ponderings is a warm, all-in-one web app for following your pets' daily life: feeding, weight, health and important moments in a single view. It supports species-specific features (lizard, cat or dog).

## 🌟 Core Features

### 📓 Pet Diary & Care Events
- Log care events: poop, shedding, calcium, vitamins, medication and more species-specific flags
- Track weight, water, food, notes and images per entry
- Entry list with editing, filtering and image lightbox
- Poop reminder banner for cats (after 24 hours) and dogs (after 48 hours)
- Optional Web Push notifications for the poop reminder, delivered even when the app is closed (needs VAPID keys on the server, see [`server/README.md`](server/README.md))
- Brumation statistics for species that need them

### 🐶 Pet Management
- Multiple pets per account, each with its own species-aware form
- Pet details with breed autocomplete
- Custom pet profile photo, shown in the header in place of the species emoji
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
- Settings for language, time format and theme (light, dark or Halloween)
- Push notification opt-in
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
- Vite 6 for build tooling, with vite-plugin-pwa
- Tailwind CSS for styling
- idb (IndexedDB) for local cache and offline outbox
- Vitest + Testing Library for tests

### Backend (`server/`)
- Fastify 5 (Node.js) for API services
- Drizzle ORM for database access and migrations
- PostgreSQL for database
- JWT in an httpOnly cookie for authentication
- WebSocket for realtime updates
- Local disk or Backblaze B2 for entry images and pet photos
- Web Push (`web-push`) for reminder notifications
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
│   ├── theme.ts             # Theme definitions (light, dark, Halloween)
│   ├── apiClient.ts         # REST API client
│   └── realtimeClient.ts    # WebSocket client
├── public/                   # Static assets, PWA icons and push service worker
├── server/                   # Fastify backend API service
│   ├── src/
│   │   ├── routes/          # API endpoints
│   │   ├── jobs/            # Background jobs (poop reminder)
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
%%{init: {"theme": "base", "themeVariables": {"fontSize": "22px", "fontFamily": "Arial, sans-serif", "lineColor": "#475569"}, "flowchart": {"nodeSpacing": 40, "rankSpacing": 80, "padding": 20, "wrappingWidth": 320, "htmlLabels": true}}}%%
flowchart TB
    subgraph Client["🖥️ CLIENT — browser / installed PWA"]
        direction LR
        UI["<b>React UI</b><br/>src/components"]
        IDB[("<b>IndexedDB</b><br/>cache + offline outbox")]
        CLIENTS["<b>apiClient + realtimeClient</b><br/>REST + WebSocket"]
        SW["<b>Service worker</b><br/>push notifications"]
    end

    subgraph Edge["🌐 FRONTEND CONTAINER"]
        NGINX["<b>Nginx</b><br/>static files + /api/* reverse proxy"]
    end

    subgraph Backend["⚙️ BACKEND CONTAINER — Fastify 5"]
        direction LR
        AUTHP["<b>Auth + pet access</b><br/>JWT in httpOnly cookie"]
        ROUTES["<b>REST routes</b><br/>pets, entries, images,<br/>push, food guide"]
        WS["<b>WebSocket rooms</b><br/>realtime updates"]
        JOB["<b>Reminder job</b><br/>poop check every 15 min"]
    end

    subgraph Data["🗄️ DATA & STORAGE"]
        direction LR
        PG[("<b>PostgreSQL</b><br/>Drizzle ORM")]
        IMG[("<b>Image storage</b><br/>local disk / Backblaze B2")]
    end

    subgraph Ext["☁️ EXTERNAL SERVICES"]
        direction LR
        BREVO["<b>Brevo</b><br/>password-reset email"]
        PUSH["<b>Web Push</b><br/>notifications to service worker"]
    end

    UI <--> IDB
    UI --> CLIENTS

    Client ==>|"HTTPS: REST + WebSocket"| Edge
    Edge ==>|"/api/* proxy"| Backend
    Backend ==>|"SQL + image files"| Data
    Backend -->|"email + push"| Ext

    classDef client fill:#dbeafe,stroke:#2563eb,stroke-width:3px,color:#1e3a8a
    classDef edge fill:#fef3c7,stroke:#d97706,stroke-width:3px,color:#78350f
    classDef backend fill:#dcfce7,stroke:#16a34a,stroke-width:3px,color:#14532d
    classDef data fill:#ede9fe,stroke:#7c3aed,stroke-width:3px,color:#4c1d95
    classDef ext fill:#fee2e2,stroke:#dc2626,stroke-width:3px,color:#7f1d1d

    class UI,IDB,CLIENTS,SW client
    class NGINX edge
    class AUTHP,ROUTES,WS,JOB backend
    class PG,IMG data
    class BREVO,PUSH ext

    style Client fill:#eff6ff,stroke:#2563eb,stroke-width:2px
    style Edge fill:#fffbeb,stroke:#d97706,stroke-width:2px
    style Backend fill:#f0fdf4,stroke:#16a34a,stroke-width:2px
    style Data fill:#f5f3ff,stroke:#7c3aed,stroke-width:2px
    style Ext fill:#fef2f2,stroke:#dc2626,stroke-width:2px
```

**Color legend:** 🔵 client · 🟠 edge/proxy · 🟢 backend · 🟣 data & storage · 🔴 external services

The application is a frontend plus a single backend service with a Postgres database:

- **Frontend (`src/`)**: React PWA providing the user interface. Caches data in IndexedDB and queues changes in an outbox while offline.
- **Backend Service (`server/`)**: Fastify application providing REST API endpoints and WebSocket realtime updates. Handles authentication, authorization, image storage and email.
- **Database**: PostgreSQL, with the schema in [`server/src/db/schema.ts`](server/src/db/schema.ts) (Drizzle).
- **Background job**: a poop reminder job runs in the backend and sends Web Push notifications to subscribed devices.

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

### Database Schema

The tables are defined in [`server/src/db/schema.ts`](server/src/db/schema.ts) and created by the migrations in [`server/drizzle/`](server/drizzle/).

```mermaid
erDiagram
    users ||--o{ pets : "creates (created_by)"
    users ||--o{ entries : "writes (user_id)"
    users ||--o{ push_subscriptions : "has"
    users |o--o{ food_guide : "edits (user_id)"
    pets ||--o{ entries : "has (pet_id)"
    pets ||--o| food_guide : "has one (pet_id)"
    entries |o--o{ pets : "last reminder (last_poop_reminder_sent_for)"

    users {
        uuid id PK
        text email UK
        text password_hash
        text password_reset_token_hash
        timestamptz password_reset_expires_at
        text nickname
        text language "default fi"
        text time_format "default 24h"
        timestamptz created_at
    }

    pets {
        uuid id PK
        text name
        text species "default lizard"
        text breed
        numeric age
        text notes
        text photo_path
        uuid created_by FK
        uuid last_poop_reminder_sent_for FK
        timestamptz created_at
        timestamptz updated_at
    }

    entries {
        uuid id PK
        uuid pet_id FK
        uuid user_id FK
        date date
        text food
        numeric weight
        numeric length
        numeric water
        text mood
        text notes
        boolean hasPooped
        boolean isShedding
        boolean is_brumating
        boolean calciumGiven
        boolean calciumD3Given
        boolean vitaminGiven
        boolean medicationGiven
        text medicationName
        text medicationDosage
        jsonb care_flags
        text_array image_paths
        timestamptz created_at
    }

    push_subscriptions {
        uuid id PK
        uuid user_id FK
        text endpoint UK
        text p256dh
        text auth
        timestamptz created_at
    }

    food_guide {
        uuid pet_id PK, FK
        uuid user_id FK
        text content
        jsonb food_lists
        timestamptz updated_at
    }
```

- All foreign keys use `ON DELETE CASCADE`, so deleting a user removes their pets, entries, push subscriptions and food guides. The exception is `pets.last_poop_reminder_sent_for`, which is set to `NULL` when the referenced entry is deleted.
- `entries` has an index on `(pet_id, date)` and `push_subscriptions` has an index on `user_id`.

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
