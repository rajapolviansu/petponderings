# Pet Ponderings 🐾

> A warm, all-in-one diary for every one of your pets: feeding, weight, health and important moments in a single view.

---

## 🐾 What is this?

**Pet Ponderings** is a React + TypeScript application for tracking your pets' daily life. The app is designed to support several different species, offering species-specific features and tracking.

In the app you can:

- create an account with an email and password, or sign in with an existing account
- reset a forgotten password (email delivery is not yet implemented in our own backend, see [Moving away from Supabase](#-moving-away-from-supabase-in-progress))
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
  J --> K["Supabase Storage<br/>entry_images<br/>(moving to our own API, phase 5.3)"]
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
- Own backend (`server/`) — Fastify 5 + Drizzle ORM + Postgres, JWT in an httpOnly cookie, bcrypt
- Supabase (`@supabase/supabase-js`) — only images (Storage) and realtime remain; auth and data have moved to our own backend
- vite-plugin-pwa (Workbox) — PWA shell and offline support
- idb (IndexedDB) — local cache and offline outbox
- Vitest + Testing Library (unit and integration tests)
- Docker + Nginx (production runtime)

---

## 🚀 Local development

The app currently needs **two** backing services:

- **our own backend (`server/`)** — sign-in plus pets, entries and the food
  guide. This is mandatory; without it you cannot sign in to the app.
- **Supabase** — only image storage and realtime updates remain. These move to
  our own backend in phases 5.3 and 5.4, after which Supabase is no longer needed.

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

#### Option A: Hosted Supabase

##### 1) Install dependencies

```bash
npm install
```

##### 2) Create `.env` in the project root

```env
VITE_API_URL=http://localhost:3001
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
VITE_SUPABASE_IMAGE_BUCKET=entry_images
```

`VITE_API_URL` points at our own backend; without it the login form is
disabled. `VITE_SUPABASE_IMAGE_BUCKET` is optional; the default is
`entry_images`.

##### 3) Run the Supabase migrations

```bash
supabase db push
```

Or run the SQL files in the `supabase/migrations/` directory in the Supabase SQL Editor.

##### 4) Start the dev server

```bash
npm run dev
```

The app is available at `http://localhost:5173` (or the port Vite reports) —
see the note above about the address having to match the backend's
`CORS_ORIGIN` setting.

#### Option B: Local Supabase (Docker)

You need Docker and the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started).

##### 1) Install dependencies

```bash
npm install
```

##### 2) Install the Supabase CLI globally

```bash
npm install -g supabase
```

##### 3) Start Docker Desktop

Make sure Docker Desktop is running before you continue.

##### 4) Start the local Supabase stack

```bash
supabase start
```

API: `http://127.0.0.1:54321` · Studio: `http://127.0.0.1:54323` · DB: port `54322`

`supabase start` runs the migrations and the `supabase/seed.sql` file automatically.

##### 5) Create `.env` with the local keys

```env
VITE_API_URL=http://localhost:3001
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
VITE_SUPABASE_IMAGE_BUCKET=entry_images
```

The local keys are deterministic. Check them with `supabase status` if needed. Restart `npm run dev` after changing `.env` (Vite reads environment variables only at startup).

##### 6) Start the dev server

```bash
npm run dev -- --port 5173
```

Open `http://localhost:5173`, or set the backend's `CORS_ORIGIN` to match the
address you use.

### A user account locally

Sign-in now goes through our own backend, so create an account from the app's
login screen ("Ei vielä tiliä? Rekisteröidy" / "No account yet? Sign up"). The
account is stored in the backend's own `users` table.

The test user in `supabase/seed.sql` (`tester@petponderings.test`) is created in
Supabase's `auth.users` table and **can no longer be used to sign in** — our own
backend does not use that table. The Supabase database can still be reset with
`supabase db reset`, and the backend-side tables with `npm run db:migrate` in
the `server/` directory.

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

The frontend tests use a mocked API client (`src/test/createApiClientMock.ts`);
the Supabase mock (`src/test/createSupabaseMock.ts`) is only needed for images
and realtime. Neither requires a running backend.

The backend tests are run separately and require a local Postgres:

```bash
cd server && npm test
```

---

## 🔄 Moving away from Supabase (in progress)

The project is migrating from Supabase to our own Node.js backend. See the full
plan in [`docs/SUPABASE_MIGRATION_PLAN.md`](docs/SUPABASE_MIGRATION_PLAN.md).

Our own backend (`server/`) is Fastify + TypeScript + Drizzle ORM + Postgres,
with a JWT in an httpOnly cookie and bcrypt-hashed passwords.

| Phase | Contents | Status |
| ----- | -------- | ------ |
| 1 | Backend skeleton, DB connection, auth | ✅ Done |
| 2 | Entries/pets/food_guide CRUD + permission checks | ✅ Done |
| 3 | Image storage (Storage replacement) | ✅ Backend done |
| 4 | Realtime (WebSocket) | 🔄 Backend done, frontend in progress |
| 5.1 | Frontend auth calls to our own API | ✅ Done |
| 5.2 | Frontend data calls to our own API | ✅ Done |
| 5.3–5.6 | Images, realtime, the rest of offline sync, removing Supabase | ⏳ In progress |
| 6 | Deploy and migrations | ⏳ Not started |

So the frontend already uses our own backend for signing in and for fetching and
saving pets, entries and the food guide. Supabase is only still needed for image
storage (phase 5.3) and realtime updates (phase 5.4), which is why
`@supabase/supabase-js` remains a dependency.

Two known gaps during the migration:

- **Email delivery is not yet implemented** in our own backend. A pet invitation
  therefore does not send an email — the invitee sees the pet by signing in with
  the same address, at which point `POST /pet-memberships/claim` attaches the
  pending membership to the account. For the same reason, password reset only
  works if you obtain the token some other way (`EXPOSE_PASSWORD_RESET_TOKEN` is
  intended for development and tests only).
- **Images and realtime still rely on Supabase**, so a fully working development
  environment needs both backing services.

See the exact per-phase status in
[`docs/SUPABASE_MIGRATION_PLAN.md`](docs/SUPABASE_MIGRATION_PLAN.md)
and the backend's usage instructions and endpoint list in
[`server/README.md`](server/README.md).

---

## 🐳 Docker release

```bash
docker build \
  --build-arg VITE_API_URL=https://api.example.com \
  --build-arg VITE_SUPABASE_URL=https://xxx.supabase.co \
  --build-arg VITE_SUPABASE_ANON_KEY=your_anon_key \
  -t pet-ponderings .
```

This `Dockerfile` builds the frontend only. Our own backend (`server/`) needs
its own runtime environment together with Postgres; the full
`docker-compose.yml` setup (postgres + backend + nginx) will be built in phase 6
of the migration.

`VITE_API_URL` is baked into the build, so it must be given as a build argument —
a runtime environment variable no longer affects the finished bundle.

---

## 📜 License

This project is licensed under the [MIT License](LICENSE).
