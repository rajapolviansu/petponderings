# Pet Ponderings 🐾

> A warm, all-in-one diary for every one of your pets: feeding, weight, health and important moments in a single view.

---

## 🐾 What is this?

**Pet Ponderings** is a React + TypeScript application for tracking your pets' daily life. The app is designed to support several different species, offering species-specific features and tracking.

In the app you can:

- create an account with an email and password, or sign in with an existing account
- reset a forgotten password (email delivery is not yet implemented in our own backend, see [Moving away from Supabase](#-moving-away-from-supabase))
- select or create a pet behind the **LEMMIKIT** (Pets) button in the top-left corner
- pick a species for the pet (lizard, cat, dog, parrot, snake, rat, hamster or other)
- invite other caretakers of the same pet by email address for shared entries (the invitation activates once the invitee signs in with that same address)
- add, edit and delete daily entries
- log care events with a single tap:
  - 💩 Poop
  - 🦎 Shedding (reptiles only)
  - 🦴 Calcium
  - 💊 Vitamin
  - ☀️ Calcium D3
  - ❄️ Rest / Brumation (reptiles only)
  - 💉 Medication (records the medication name and dosage)
- track species-specific care events (`care_flags`), for example
  - 🐶 Dog: vaccination, tick treatment, deworming, teeth, nails, paw wax, coat care, walks
  - 🐱 Cat: litter box, nails, hairball prevention, vaccination, deworming, teeth
  - 🦜 Parrot: moulting, beak & nails, fresh food, cuttlebone, UV light, flight time, bath
  - 🐀🐹 Rat / hamster: cage cleaning, enrichment, teeth (rats also get tumour and respiratory checks)
- record water intake, weight, length, food, notes and images (up to 3 per entry)
- browse entry images in a lightbox view
- filter the list by state (a filter menu with its own heading)
- see the weight curve and species-specific statistics (such as brumation status for reptiles)
- maintain a per-pet food guide (species-specific templates as default placeholder text + editable, shared text; empty until someone adds content)
- generate a printable veterinary report for a selected date range (including a summary of species-specific care events)
- use the app offline: the most recently loaded pets and entries are read from the cache without a network connection, and changes made while offline are queued and synced automatically once the connection returns (an on-screen banner reports the state)
- use the app as a PWA (Progressive Web App) on mobile devices, including offline startup
- switch between the light and dark theme

---

## 🗺️ Application flow diagram

```mermaid
flowchart LR
  %% Nodes
  A["👤 User opens the app"] --> B{"🔐 Does a session exist?"}
  B -->|No| C["🪪 Login view"]
  C --> D["Own API<br/>POST /auth/login"]
  C --> D2["Password reset<br/>POST /auth/reset-password"]
  D --> E["✅ Session active<br/>JWT in an httpOnly cookie"]
  D2 --> C
  B -->|Yes| E

  E --> V["🐾 LEMMIKIT dialog<br/>select or create a pet"]
  V --> W["GET/POST /pets<br/>+ POST /pet-memberships/claim"]
  W --> F

  E --> F["📥 Fetch the selected pet's entries<br/>GET /pets/:petId/entries"]
  F --> G["🏠 Diary view<br/>(Stats + List + Form)"]
  G --> H["➕ Add / ✏️ Edit / 🗑️ Delete entry"]
  H --> I["💾 Own API<br/>POST / PATCH / DELETE"]
  I --> F

  G --> J["🖼️ Upload images (max 3)"]
  J --> K["Own API<br/>POST /pets/:petId/entries/:entryId/images"]
  K --> L["Save image_paths on the entry"]
  L --> I

  G --> M["🧪 Filter entries<br/>(poop, rest, water...)"]
  G --> N["📈 Statistics and trends<br/>(species-specific logic)"]

  G --> O["📄 Report date range"]
  O --> P["👁️ Preview in a popup window"]
  P --> Q["🖨️ Print / save as PDF"]

  E --> R["🥗 Food guide (species-specific)"]
  R --> S["GET/PUT /pets/:petId/food-guide<br/>shared content"]

  E --> T["🎨 Theme switch"]
  T --> U["localStorage (pp-theme)"]

  %% Colors
  classDef user fill:#FDE68A,stroke:#B45309,color:#7C2D12,stroke-width:2px;
  classDef auth fill:#DDD6FE,stroke:#6D28D9,color:#3B0764,stroke-width:2px;
  classDef data fill:#BFDBFE,stroke:#1D4ED8,color:#1E3A8A,stroke-width:2px;
  classDef ui fill:#BBF7D0,stroke:#15803D,color:#14532D,stroke-width:2px;
  classDef media fill:#FBCFE8,stroke:#BE185D,color:#831843,stroke-width:2px;
  classDef report fill:#FECACA,stroke:#B91C1C,color:#7F1D1D,stroke-width:2px;
  classDef settings fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px;
  classDef guide fill:#A7F3D0,stroke:#0F766E,color:#134E4A,stroke-width:2px;

  class A user;
  class B,C,D,D2,E auth;
  class F,I,S,W data;
  class G,H,M,N,V ui;
  class J,K,L media;
  class O,P,Q report;
  class T,U settings;
  class R guide;
```



The diagram shows the main path: sign in → select or create a pet (set the species) → fetch data → use the diary (CRUD + images + filtering + stats) → reporting.

---

## 🛠 Technologies

- React 18
- TypeScript 5
- Vite 5 (PWA support)
- Own backend (`server/`) — Fastify 5 + Drizzle ORM + Postgres, JWT in an httpOnly cookie, bcrypt, WebSocket realtime
- vite-plugin-pwa (Workbox) — PWA shell and offline support
- idb (IndexedDB) — local cache and offline outbox
- Vitest + Testing Library (unit and integration tests)
- Docker + Nginx (production runtime)

---

## 🚀 Local development

The app is fully self-hosted: the only backing service you need is **our own
backend (`server/`)**, backed by a local Postgres. Supabase is no longer used
anywhere in the running app (see [Moving away from Supabase](#-moving-away-from-supabase)).

The steps below run the frontend on Vite's dev server with hot reload, which is
what you want while developing.

### 1) Start our own backend

See [`server/README.md`](server/README.md) for detailed instructions and the
endpoint list. You need a local Postgres.

```bash
cd server
cp .env.example .env   # fill in at least DATABASE_URL and JWT_SECRET
npm install
npm run db:migrate
npm run dev            # http://localhost:3001
```

> **A note about the address:** the backend's `CORS_ORIGIN` (default
> `http://localhost:5173`) is compared as a string, and the session travels in a
> cookie. `http://127.0.0.1:5173` and `http://localhost:5173` are different
> origins, so open the frontend at the same address `CORS_ORIGIN` states —
> otherwise every API call fails with a CORS error. Alternatively, set
> `CORS_ORIGIN` to match the address you use.

### 2) Start the frontend

##### 1) Install dependencies

```bash
npm install
```

##### 2) Create `.env` in the project root

```env
VITE_API_URL=http://localhost:3001
```

`VITE_API_URL` points at our own backend; without it the login form is
disabled. It is the only frontend variable in `.env.example` — the backend's
variables (`DATABASE_URL`, `JWT_SECRET`, storage path, etc.) live in
[`server/.env.example`](server/.env.example) instead.

##### 3) Start the dev server

```bash
npm run dev
```

The app is available at `http://localhost:5173` (or the port Vite reports) —
see the note above about the address having to match the backend's
`CORS_ORIGIN` setting.

### A user account locally

Create an account from the app's login screen ("Ei vielä tiliä? Rekisteröidy" /
"No account yet? Sign up"). The account is stored in the backend's own `users`
table (local Postgres).

`npm run db:migrate` does **not** clear it: it only applies migrations that
haven't run yet, and is a no-op against an up-to-date database. To start from a
clean slate, drop the account row (`delete from users where email = '…'` —
pets and entries cascade with it), or drop and recreate the database and run
`npm run db:migrate` again.

---

## 📜 NPM scripts


| Command              | Description                                                        |
| -------------------- | ------------------------------------------------------------------ |
| `npm run dev`        | Dev server (Vite)                                                  |
| `npm run build`      | TypeScript check (`tsc -b`) + production build                     |
| `npm run preview`    | Preview the production build locally                               |
| `npm test`           | Vitest tests (mocked API client, no running backend required)       |
| `npm run test:watch` | Vitest in watch mode                                               |

The backend's own tests are run separately in the `server/` directory (`npm test`);
they require a local Postgres, see [`server/README.md`](server/README.md).

---

## 📱 Responsive UI and PWA

- **PWA support**: the app can be installed to the home screen on most modern browsers, giving an app-like experience.
- **Pet management**: the **LEMMIKIT** (Pets) button in the top-left corner opens management. You can create a new pet, choose its species and invite members.
- **Species-specific UI**: the interface adapts to the selected pet's species (for example, brumation and shedding fields are shown for reptiles).
- **Mobile use**: the view switcher at the bottom of the screen makes navigation easier on small screens.

---

## 🗄 Database

The same schema now lives in two places: the original
`supabase/migrations/*.sql` files and the Drizzle schema derived from them,
[`server/src/db/schema.ts`](server/src/db/schema.ts), which our own backend
uses. The SQL examples below come from the Supabase migrations. The backend's
references are defined in `server/src/db/schema.ts`; `references auth.users(id)`
does not automatically become the backend's `users` table.
### public.pets

```sql
create table public.pets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  species text not null default 'lizard', -- lizard, cat, dog, parrot, snake, rat, hamster, other
  created_by uuid references auth.users(id),
  created_at timestamptz default now()
);
```

### public.entries

```sql
create table public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  pet_id uuid references public.pets(id) on delete cascade,
  created_at timestamptz not null default now(),
  date date not null,
  food text,
  water numeric default 0 not null,
  weight numeric,
  length numeric,
  mood text,
  notes text,
  image_paths text[] not null default '{}',
  "hasPooped" boolean default false not null,
  "isShedding" boolean default false not null, -- reptiles only
  "calciumGiven" boolean default false not null,
  "vitaminGiven" boolean default false not null,
  "calciumD3Given" boolean default false not null,
  is_brumating boolean default false not null, -- reptiles only
  "medicationGiven" boolean default false not null,
  "medicationName" text,
  "medicationDosage" text,
  care_flags jsonb not null default '{}', -- species-specific care entries, see SPECIES_CARE_CATEGORIES
  constraint entries_image_paths_max_3 check (coalesce(cardinality(image_paths), 0) <= 3)
);
```

### Migrations in this repo

`supabase/migrations/` contains the ready-made migrations (in execution order):


| File                                                  | Description                                  |
| ----------------------------------------------------- | -------------------------------------------- |
| `20260403100000_create_entries_base_table.sql`        | Base `entries` table for an empty database   |
| ...                                                   | (Earlier column and table additions)         |
| `20260602124500_add_shared_pets_and_pet_scoped_entries.sql` | Shared pets and pet_id                 |
| `20260603140000_entries_image_paths_array.sql`        | Multiple images (`image_paths`, max 3)       |
| `20260616185000_scope_food_guide_to_pets.sql`         | Food guide scoped per pet                    |
| `20260628203500_add_pet_species.sql`                  | Pet species and updated creation RPC         |
| `20260715170000_add_entries_medication_columns.sql`   | Medication tracking (`medicationGiven` etc.) |
| `20260727120000_add_entries_care_flags.sql`           | Species-specific care entries (`care_flags`) |

---

## 🧪 Testing

```bash
npm test
```

The frontend tests use a mocked API client (`src/test/createApiClientMock.ts`)
and a mocked realtime client (`src/test/createRealtimeClientMock.ts`) — neither
requires a running backend.

The backend tests are run separately and require a local Postgres:

```bash
cd server && npm test
```

---

## 🔄 Moving away from Supabase

The project has migrated from Supabase to our own Node.js backend; only the
deploy step remains. See the full plan in
[`docs/SUPABASE_MIGRATION_PLAN.md`](docs/SUPABASE_MIGRATION_PLAN.md).

Our own backend (`server/`) is Fastify + TypeScript + Drizzle ORM + Postgres,
with a JWT in an httpOnly cookie and bcrypt-hashed passwords.

| Phase | Contents | Status |
| ----- | -------- | ------ |
| 1 | Backend skeleton, DB connection, auth | ✅ Done |
| 2 | Entries/pets/food_guide CRUD + permission checks | ✅ Done |
| 3 | Image storage (Storage replacement) | ✅ Done |
| 4 | Realtime (WebSocket) | ✅ Done |
| 5.1 | Frontend auth calls to our own API | ✅ Done |
| 5.2 | Frontend data calls to our own API | ✅ Done |
| 5.3 | Frontend image upload/fetch to our own API | ✅ Done |
| 5.4 | Frontend realtime to the backend WebSocket | ✅ Done |
| 5.5 | Offline sync for image mutations | ⏳ Not started |
| 5.6 | Remove `@supabase/supabase-js` and Supabase test mocks | ✅ Done |
| 6 | Deploy and migrations | ⏳ In progress |

The frontend now uses our own backend exclusively for signing in and for
fetching and saving pets, entries, images, the food guide and realtime
updates. `@supabase/supabase-js` has been removed from `package.json`; the
`supabase/` directory only remains as the historical source of the database
schema (see [Database](#-database) below).

Two known gaps remain:

- **Email delivery is not yet implemented** in our own backend. A pet invitation
  therefore does not send an email — the invitee sees the pet by signing in with
  the same address, at which point `POST /pet-memberships/claim` attaches the
  pending membership to the account. For the same reason, password reset only
  works if you obtain the token some other way (`EXPOSE_PASSWORD_RESET_TOKEN` is
  intended for development and tests only).
- **Offline image mutations are still disabled** (phase 5.5): the image picker
  stays disabled while offline, since queuing image uploads/deletes in the
  outbox hasn't been implemented yet.

See the exact per-phase status in
[`docs/SUPABASE_MIGRATION_PLAN.md`](docs/SUPABASE_MIGRATION_PLAN.md)
and the backend's usage instructions and endpoint list in
[`server/README.md`](server/README.md).

---

## 🐳 Docker deployment

Two Dockerfiles build the app: the root [`Dockerfile`](Dockerfile) builds the
Vite bundle and serves it with nginx, reverse-proxying `/api/*` to the
backend, and [`server/Dockerfile`](server/Dockerfile) builds the Fastify
backend (see [`server/README.md`](server/README.md), "Docker", for that image
in detail — migrations, image storage, health checks). They are meant to run
as separate containers against a Postgres database; see
"Deploying to Coolify" below for the recommended production setup, or run the
three side by side locally:

```bash
docker network create pet-ponderings-net   # once
docker run -d --name pet-ponderings-db --network pet-ponderings-net \
  -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=pet_ponderings postgres:16-alpine
docker build -t pet-ponderings-server ./server
docker run -d --name pet-ponderings-server --network pet-ponderings-net \
  -p 3001:3001 -v pet-ponderings-uploads:/app/uploads \
  -e DATABASE_URL=postgres://postgres:postgres@pet-ponderings-db:5432/pet_ponderings \
  -e JWT_SECRET=local-dev-secret-not-for-production \
  pet-ponderings-server
docker build --build-arg VITE_API_URL=/api -t pet-ponderings .
docker run -d --name pet-ponderings-frontend --network pet-ponderings-net \
  -p 8080:80 -e BACKEND_URL=http://pet-ponderings-server:3001 \
  -e BACKEND_HOST=pet-ponderings-server:3001 pet-ponderings
```

Then open <http://localhost:8080>. Entry images are written to disk, not to
Postgres, so without the `pet-ponderings-uploads` volume every uploaded image
is lost on redeploy.

### `VITE_API_URL` is a build argument, not an environment variable

Vite inlines `import.meta.env.VITE_API_URL` into the bundle at build time
([src/apiClient.ts](src/apiClient.ts#L18)), so setting it at runtime has no
effect on the finished JavaScript — it has to be passed as a build argument.
The default is `/api`, a same-origin relative base:
[`nginx.conf.template`](nginx.conf.template) reverse-proxies `/api/*`
(stripping the prefix) to the backend, including the `/api/realtime`
WebSocket endpoint, so the browser never needs the backend's own origin.

```bash
docker build --build-arg VITE_API_URL=/api -t pet-ponderings .
```

Pass an absolute URL instead only if the frontend and backend are ever
deployed on two separate public origins — see "Production values" below for
why that also brings the `SameSite=Lax` cookie constraint back into play.

The root `Dockerfile` fails the build if `VITE_API_URL` is empty, rather than
silently baking in an empty string that falls back to `http://localhost:3001`
at runtime — set it explicitly for every build.

On Coolify specifically: mark `VITE_API_URL` **Available at Buildtime** in the
service's environment variables, or it never reaches `build.args` and the
build fails the check above. And because Vite inlines the value into the
compiled bundle rather than reading it at container startup, changing it and
restarting the running container has no effect — you must trigger a
**Redeploy** so the image is rebuilt with the new value baked in.

### Production values that differ from the local defaults

Every one of these must be overridden in production:

| Variable        | Local default            | Production                                                                 |
| --------------- | ------------------------ | -------------------------------------------------------------------------- |
| `JWT_SECRET`    | `local-dev-secret-…`     | **A long random secret.** It signs every session cookie.                    |
| `POSTGRES_PASSWORD` | `postgres`           | A generated password (or a managed Postgres, see below).                   |
| `COOKIE_SECURE` | `false`                  | `true` behind HTTPS. Left false locally because a browser drops a `Secure` cookie served over plain `http://localhost` — login appears to succeed and every following request is a 401. |
| `CORS_ORIGIN`   | `http://localhost:8080`  | The frontend's public origin, e.g. `https://pets.busydays.fi`. Not load-bearing for the browser any more (see below) — only still checked by non-browser/cross-origin callers. |
| `VITE_API_URL`  | `/api`                   | Leave as `/api` for the normal same-origin setup. Only set a backend origin, e.g. `https://api.busydays.fi`, if frontend and backend are deployed on two separate public origins. |
| `EXPOSE_PASSWORD_RESET_TOKEN` | `false`    | `false`, always. `true` hands a usable password-reset token to anyone who can name a registered email address. |

nginx reverse-proxies `/api/*` to the backend
([nginx.conf.template](nginx.conf.template)), so the browser only ever talks
to one origin — the frontend's. That also sidesteps a cookie footgun: the
session cookie is `SameSite=Lax` with no environment override
([server/src/plugins/auth.ts](server/src/plugins/auth.ts)), so if the
frontend and backend ever go back to separate origins, those origins must
share a registrable domain (`pets.busydays.fi` + `api.busydays.fi` is fine,
two unrelated domains are not) or the browser silently drops the cookie and
login will appear to fail for no visible reason.

## 🚀 Deploying to Coolify

Three separate Coolify resources deploy the app — a managed Postgres, the
backend and the frontend — each on its own deploy schedule. The same
[`Dockerfile`](Dockerfile) and [`server/Dockerfile`](server/Dockerfile) used
locally are used here too, configured by environment variables instead of a
shared project network:

- **nginx's upstream.** [`nginx.conf.template`](nginx.conf.template) is a
  template rendered at container startup (nginx's own entrypoint runs
  `envsubst` over `/etc/nginx/templates/`), so the backend's address comes from
  `BACKEND_URL` / `BACKEND_HOST` rather than being baked in.
- **Migrations.** [`server/docker-entrypoint.sh`](server/docker-entrypoint.sh)
  applies them before starting the server on every container start. Running
  it more than once is safe — `runMigrations()` takes a Postgres advisory
  lock and Drizzle skips what is already applied
  ([server/src/db/migrate.ts](server/src/db/migrate.ts)).

#### 1) Postgres — a Coolify managed database

Create it as a **PostgreSQL** resource, not from a Dockerfile: backups,
version upgrades and the connection string come from Coolify's UI. Copy its
**internal** connection URL for the next step; the backend reaches it inside
Coolify's network, so it needs no public port.

#### 2) Backend — Dockerfile resource, base directory `/server`

| Setting | Value |
| ------- | ----- |
| Build pack | Dockerfile |
| Base directory | `/server` |
| Port | `3001` |
| Domain | e.g. `https://api.example.com` |

Environment variables (all runtime — none of these are build arguments):

| Variable | Value |
| -------- | ----- |
| `DATABASE_URL` | The managed Postgres internal URL from step 1 |
| `JWT_SECRET` | A long random secret — it signs every session cookie |
| `COOKIE_SECURE` | `true` |
| `CORS_ORIGIN` | The frontend's public origin, e.g. `https://pets.example.com` |
| `EXPOSE_PASSWORD_RESET_TOKEN` | `false`, always |
| `RUN_MIGRATIONS` | Leave unset (defaults to `true`). Set `false` only if something else applies migrations |

Add a **persistent volume mounted at `/app/uploads`**. Entry images are written
to the filesystem ([server/src/lib/imageStorage.ts](server/src/lib/imageStorage.ts));
without the volume every uploaded image is lost on redeploy.

The image ships a `HEALTHCHECK` against `GET /health`, so Coolify's own health
gate works without extra configuration.

#### 3) Frontend — Dockerfile resource, repository root

| Setting | Value |
| ------- | ----- |
| Build pack | Dockerfile |
| Base directory | `/` |
| Port | `80` |
| Domain | e.g. `https://pets.example.com` |

| Variable | Value | When |
| -------- | ----- | ---- |
| `VITE_API_URL` | `/api` | **Build time** — mark it *Available at Buildtime*, or the build fails its own required-argument check |
| `BACKEND_URL` | `https://api.example.com` | Runtime — scheme included, no trailing slash |
| `BACKEND_HOST` | `api.example.com` | Runtime — hostname only, no scheme |

`VITE_API_URL` stays `/api`: nginx does the crossing to the backend, so the
browser still sees a single origin. That keeps CORS irrelevant to the browser
and keeps the `SameSite=Lax` session cookie working, which an absolute
`VITE_API_URL` would not (see "Production values" above).

`BACKEND_URL` and `BACKEND_HOST` must agree. `BACKEND_HOST` becomes the `Host`
header, which is how Coolify's Traefik picks the router for the backend —
send the frontend's own hostname there and every `/api` call 404s while the
backend itself looks perfectly healthy.

#### Things worth knowing

- **`BACKEND_URL` must resolve when the frontend container starts.** nginx
  resolves the upstream at config load, so a frontend pointed at a domain that
  is not attached to the backend yet fails to start with
  `host not found in upstream` in its logs. Deploy the backend and attach its
  domain first.
- **API traffic leaves and re-enters through Traefik.** nginx proxies to the
  backend's public FQDN, not to a container on a shared network — Coolify gives
  application containers deploy-specific names, so there is no stable internal
  hostname to target. The extra hop is one local round trip through
  `coolify-proxy`.
- **`VITE_API_URL` is inlined at build time.** Changing it and restarting the
  frontend does nothing; trigger a **Redeploy**.

---

## 📜 License

This project is licensed under the [MIT License](LICENSE).
