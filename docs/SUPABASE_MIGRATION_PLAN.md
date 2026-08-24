# Moving off Supabase — migration plan

Goal: replace Supabase (Auth, Database, Storage, Realtime) with an in-house
Node.js backend, so that the current React/Vite SPA frontend and the
offline-first architecture (`src/offline/`, see `docs/OFFLINE_SUPPORT.md`)
stay mostly unchanged — only the data layer changes.

## Current state (starting point)

- **Frontend**: React 18 + TypeScript + Vite SPA, PWA, offline support via IndexedDB.
- **Backend**: none — everything calls Supabase directly from the browser.
- **Supabase usage**:
  - Auth: email/password, password reset, magic link invites
    (`src/components/Login.tsx`, `src/App.tsx`)
  - Database: tables `entries`, `pets`, `food_guide`, `pet_members` +
    RPC functions `claim_pet_memberships_for_current_user` and
    `create_pet_with_memberships`
  - RLS: per-user/per-pet permissions across 20 migration files
    (`supabase/migrations/`)
  - Storage: images for entries (`EntryForm.tsx`, `resolveStorageImageUrl.ts`)
  - Realtime: `postgres_changes` channels for the `entries`, `pets`,
    `pet_members`, `food_guide` tables
- **Deploy**: Docker multi-stage build, `VITE_SUPABASE_*` env vars baked
  into the Vite build at build time, nginx serves the static build.

## Target architecture

| Area | Solution |
|---|---|
| API backbone | Node.js + TypeScript + Fastify, new `server/` directory in the same repo |
| Database | Same Postgres schema, self-hosted (Docker container), Drizzle ORM |
| Auth | JWT (httpOnly cookie) + bcrypt, own `users` table replaces Supabase's `auth.users` table |
| Authorization (replacing RLS) | Middleware/query-level checks per pet/entry ownership, same logic as the current RLS migrations |
| Storage | Images on a Docker volume on disk, or MinIO (S3-compatible), own upload/signed-URL endpoint |
| Realtime | WebSocket (`@fastify/websocket`), broadcast to per-pet "rooms" |
| RPC functions | Regular API endpoints running the same transaction logic |
| Deploy | `docker-compose.yml`: postgres + backend + nginx/frontend |

## Status overview

| Phase | Description | Status |
|---|---|---|
| 1 | Backend skeleton, DB connection, Auth | ✅ Done |
| 2 | Entries/Pets/Food guide CRUD + authorization checks | ✅ Done |
| 3 | Image storage (Storage replacement) | ✅ Done |
| 4 | Realtime (WebSocket) | ✅ Done (frontend reconnect/backoff landed as part of phase 5.4) |
| 5 | Move frontend to the in-house API | ⏳ Split into issues [#100](https://github.com/Rosakai-Labs/pet-ponderings/issues/100)–[#105](https://github.com/Rosakai-Labs/pet-ponderings/issues/105) |
| 6 | Deploy and run migrations | ⏳ In progress — [#118](https://github.com/Rosakai-Labs/pet-ponderings/issues/118) (backend image), [#119](https://github.com/Rosakai-Labs/pet-ponderings/issues/119) (`docker-compose.yml`) and [#120](https://github.com/Rosakai-Labs/pet-ponderings/issues/120) (migrations on deploy) done |

So the frontend still uses Supabase normally for now — `server/` has been
built and tested alongside it, but isn't wired up yet.

## Phases

Each phase is implemented and verified separately before moving to the
next one. The frontend keeps using Supabase until phase 5 is done, so the
app stays functional throughout.

### Phase 1 — Backend skeleton, DB connection, Auth ✅ Done
- [x] New `server/` (Fastify + TypeScript), own `package.json`/`tsconfig.json`
- [x] Postgres connection (Drizzle ORM), schema derived from the existing
  `supabase/migrations/*.sql` files (tables `users`, `entries`,
  `pets`, `pet_members`, `food_guide`)
- [x] Migration tool (Drizzle Kit) for new migrations
- [x] Auth endpoints: `POST /auth/register`, `POST /auth/login`,
  `POST /auth/logout`, `POST /auth/reset-password`, `GET /auth/session`
- [x] JWT httpOnly cookie, bcrypt password hashing
- [x] Basic health check (`GET /health`)
- [x] **Not yet** wired to the frontend — backend only, testable e.g.
  via curl/Postman

See [`server/README.md`](../server/README.md) for usage instructions.

### Phase 2 — Entries/Pets/Food guide CRUD + authorization checks ✅ Done
- [x] REST endpoints: `pets`, `pet_members`, `entries`, `food_guide`
  (CRUD + listing, filtering by pet_id)
- [x] Middleware that checks the user's pet membership per request
  (replaces RLS policies at the application level, see
  `server/src/plugins/petAuth.ts` and `server/src/lib/petAccess.ts`)
- [x] `claim_pet_memberships_for_current_user` and
  `create_pet_with_memberships` logic as their own endpoints
  (transactional, same behavior as the current RPC functions,
  see `server/src/routes/petMemberships.ts`)
- [x] Calls testable directly against the API, frontend unchanged so far

### Phase 3 — Image storage (Storage replacement) ✅ Done
- [x] Upload endpoint (`POST /pets/:petId/entries/:entryId/images`,
  multipart/form-data), stored on disk under `STORAGE_DIR`
  (a Docker volume in production), see `server/src/lib/imageStorage.ts`
  and `server/src/routes/entryImages.ts`
- [x] Image fetching: signed URL endpoint (`GET
  /pets/:petId/entries/:entryId/images/signed-url` returns a short-lived
  `/storage/image` link) matching the current `resolveStorageImageUrl.ts`
  logic (`createSignedUrl`), see `server/src/lib/imageSigning.ts` and
  `server/src/routes/storage.ts`
- [x] Delete endpoint (`DELETE /pets/:petId/entries/:entryId/images`)
- [x] File size/type validation: 50MiB limit (same as the current
  Supabase default) and allowed types `image/jpeg|png|webp|gif`
- [x] Max 3 images per entry enforced server-side, same limit as the
  frontend's `MAX_ENTRY_IMAGES`
- [x] Tests: `server/test/entryImages.test.ts`

### Phase 4 — Realtime (WebSocket) ✅ Done
- [x] `@fastify/websocket`, logged-in users join per-pet rooms
  (`pet:<id>`), see `server/src/realtime/`
- [x] Broadcast entries/pets/pet_members/food_guide changes to room
  members (as part of the CRUD endpoints, see the `broadcastToPetRoom`
  calls in the `entries.ts`, `pets.ts`, `petMembers.ts`, `foodGuide.ts`
  routes)
- [x] Frontend reconnect/backoff logic — landed as part of phase 5.4
  below (`src/realtimeClient.ts`)

### Phase 5 — Move frontend to the in-house API ⏳ Split into issues

The phase has been split into separate GitHub issues, generally done in
the order below (5.2–5.5 depend on issue 5.1):

- [x] [#100](https://github.com/Rosakai-Labs/pet-ponderings/issues/100) —
  Phase 5.1: New `src/apiClient.ts` replaces Supabase auth and data calls;
  `src/supabaseClient.ts` remains for Storage and realtime
- [x] [#101](https://github.com/Rosakai-Labs/pet-ponderings/issues/101) —
  Phase 5.2: Migrate Entries/Pets/Food guide data calls (`.from(...)`,
  RPC replacements) to apiClient. No `supabase.from(...)`/`supabase.rpc(...)`
  calls remain in `src/`. Notes:
  - The write path of `src/offline/syncOutbox.ts` was migrated here too,
    rather than waiting for 5.5: leaving it behind would have replayed
    offline-queued writes into Supabase while online writes went to the new
    backend. 5.5 still covers the rest of the offline sync design.
  - `POST /pets/:petId/entries` now accepts a client-supplied `id` so an
    entry created offline keeps the same row when a queued edit replays, and
    answers `409` to a replayed id so the outbox can drop the mutation.
  - Pet invite emails (`supabase.auth.signInWithOtp`) were dropped: the
    backend has no email sending yet. Invites activate when the invited
    person registers with that address and `POST /pet-memberships/claim`
    attaches the pending membership. Invite email needs its own issue.
- [x] [#102](https://github.com/Rosakai-Labs/pet-ponderings/issues/102) —
  Phase 5.3: Migrate image upload/fetch to the storage replacement. Notes:
  - The image endpoints require an existing entry row
    (`POST /pets/:petId/entries/:entryId/images`), but `EntryForm.tsx` lets a
    photo be attached before a brand-new entry is ever saved. The entry's id
    is now generated up front and the first image upload silently creates
    the row early (`ensureEntryExists`); the final submit then `PATCH`es
    that same row instead of `POST`ing a second one. Closing the form
    without submitting deletes the draft row again so it doesn't linger as
    a near-empty phantom entry.
  - Because that draft can be saved through `onUpdate` for an entry
    `App.tsx` never put in local state via `addEntry`, `updateEntry` now
    upserts into the local `entries` array instead of assuming a match —
    otherwise the saved entry would silently not appear until next fetch.
  - `resolveStorageImageUrl.ts`/`removeStorageImagePaths` read the `petId`
    and `entryId` back out of the stored path itself (server writes paths as
    `<petId>/<entryId>/<uuid>.<ext>`), so `EntryImages.tsx`/`ImageLightbox.tsx`
    needed no changes — they only ever handled resolved URLs.
  - Pre-migration Supabase Storage paths don't match that shape and now
    resolve to `null` (image simply doesn't render) rather than erroring —
    migrating those old images is still out of scope, see below.
  - Offline image mutations remain blocked in the UI (file input disabled
    while offline) and are still deferred to 5.5, unchanged by this phase.
- [x] [#103](https://github.com/Rosakai-Labs/pet-ponderings/issues/103) —
  Phase 5.4: Migrate realtime channels to WebSocket + reconnect/backoff.
  Notes:
  - New `src/realtimeClient.ts` holds one shared WebSocket per tab
    (`/realtime`), with per-pet room join/leave (ref-counted, so e.g. the
    entries list and the food guide can independently join the same pet)
    and exponential backoff with jitter on disconnect (1s doubling up to a
    30s cap). It also listens to the browser's own `online`/`offline`
    events directly, closing the socket immediately on `offline` and
    reconnecting right away on `online` instead of waiting out the backoff
    timer — verified against `useOnlineStatus`/`OfflineBanner`, which key
    off the same browser events and stay consistent with the socket state.
  - `src/hooks/useRealtimeChange.ts` joins a pet's room for the life of a
    component and calls back on matching `{table, petId}` changes —
    used by `App.tsx` (entries) and `FoodGuide.tsx` (food_guide) in place
    of the old `postgres_changes` listeners.
  - Broadcasts are always scoped to a pet's own room (`server/src/realtime/rooms.ts`),
    unlike the old Supabase channels which received every `pets`/`pet_members`
    row regardless of which pet it belonged to (RLS filtered visibility
    instead). To keep the same effective behavior, `App.tsx` joins the room
    of every pet the user currently has — not just the active one — so a
    co-owner renaming a pet or changing a membership role is still noticed.
  - `supabase` is no longer imported anywhere in `src/`; `supabaseClient.ts`
    and the `@supabase/supabase-js` dependency are left in place for 5.6 to
    remove.
  - Manually tested end-to-end (local Postgres + backend + two browser
    windows on the same pet, one driven via Playwright): live entry sync
    between windows with no reload, `OfflineBanner` turning on/off in step
    with a dropped/restored connection, missed changes arriving once
    reconnected, and reconnection after an actual backend restart (the
    non-browser-event backoff path).
- [ ] [#104](https://github.com/Rosakai-Labs/pet-ponderings/issues/104) —
  Phase 5.5: Migrate offline sync to the new API. The `syncOutbox.ts` write
  path already landed with 5.2 (see above). Notes:
  - Realtime/outbox interplay hardened: `loadPets`/`fetchEntries` in
    `App.tsx` can each be triggered independently by the outbox-flush-on-
    reconnect effect, a realtime change, or a plain mount/pet-switch, and
    these calls could end up in flight together. Previously, whichever
    response happened to land last won — a slow response from an older call
    could clobber state with data staler than what a newer call already
    applied (e.g. a realtime-triggered refetch racing the reconnect
    reconciliation fetch). Both functions now track a per-call request id so
    only the most recently *issued* call's result is ever applied,
    regardless of resolution order. Covered by a new regression test in
    `src/App.integration.test.tsx` ("App realtime + outbox interplay"),
    which also extended the realtime client test mock
    (`src/test/createRealtimeClientMock.ts`) to actually deliver messages to
    registered listeners (`__emitChange`) instead of silently dropping them.
  - Still remaining: image mutations queued offline (blocked on 5.3) — the
    image picker stays disabled while offline; see `OFFLINE_SUPPORT.md`'s
    "no image blobs in IndexedDB" note. This is a larger, separate scope
    decision and hasn't been started.
- [x] [#105](https://github.com/Rosakai-Labs/pet-ponderings/issues/105) —
  Phase 5.6: Update tests/mocks and remove `@supabase/supabase-js`
  from `package.json`. Notes:
  - `src/supabaseClient.ts` and the `@supabase/supabase-js` dependency are
    gone; `mockPet`/`mockSession` moved from the deleted
    `src/test/createSupabaseMock.ts` into `src/test/createApiClientMock.ts`,
    and the now-pointless `src/test/supabaseClient.mock.ts` (there is no
    `supabaseClient` left to mock) was deleted along with its
    `vi.mock(...)` import in `src/test/setup.ts`.
  - `VITE_SUPABASE_*`/`SUPABASE_*` typings dropped from `src/vite-env.d.ts`;
    no code references those env vars any more (`.env.example` itself is
    left for the phase 6 cleanup, as planned).
  - The root `npm test` (vitest) was silently picking up `server/test/*`
    without the backend's own `server/vitest.config.ts` env/DB setup,
    failing 8 suites unrelated to this change; added a `server/**` test
    exclude in `vite.config.ts` so `npm test` covers the frontend only,
    same as `cd server && npm test` already covers the backend.
  - `vite.config.ts`'s PWA `workbox.runtimeCaching` rules for the old
    `/rest/v1/`/`/storage/v1/object/` Supabase paths (see
    `docs/OFFLINE_SUPPORT.md`) were left untouched — they've matched
    nothing since the phase 5.2/5.3 API migration, but replacing them
    with equivalent caching for the new API paths is a behavior change
    beyond this issue's scope.

### Phase 6 — Deploy and run migrations ⏳ In progress
- [x] [#118](https://github.com/Rosakai-Labs/pet-ponderings/issues/118) —
  Phase 6.1: Containerize the Fastify backend (`server/Dockerfile`)
- [x] [#119](https://github.com/Rosakai-Labs/pet-ponderings/issues/119) —
  Phase 6.2: `docker-compose.yml`: `postgres` + `backend` (new Fastify
  service) + `nginx` (frontend, as now). Named volumes `postgres-data` and
  `backend-uploads`, a Postgres healthcheck gating the backend, and
  `VITE_API_URL` passed as a build argument. Notes:
  - Drizzle migrations run as a one-shot `migrate` service that reuses the
    backend image and must exit 0 before `backend` starts, which is the
    mechanism 6.3 below builds on. Without it a fresh
    `postgres-data` volume has no tables and the first login fails.
  - `nginx.conf` was **not** turned into an `/api` reverse proxy: the
    frontend keeps calling the backend directly at `VITE_API_URL`, so both
    services need a public origin and `CORS_ORIGIN` must name the frontend's
    origin. The session cookie is `SameSite=Lax`, so the two origins have to
    share a registrable domain.
  - Deployment target decided and written down in README.md ("Deployment
    target: Coolify consumes this file"): production runs this compose file
    as a **single Coolify Docker Compose resource**, not as three separate
    Coolify resources, so the deployed stack is the stack tested locally.
  - Verified end to end from a clean state (`down -v`, then
    `up --build`): migrations applied, register + login + authenticated
    write succeed with the correct `Access-Control-Allow-Origin`, an image
    upload lands on the volume, and both the database rows and the uploaded
    file survive a `down`/`up` cycle.
- [x] [#120](https://github.com/Rosakai-Labs/pet-ponderings/issues/120) —
  Phase 6.3: Run migrations at startup/in CI (Drizzle Kit migrate). The
  mechanism landed with 6.2 as the one-shot `migrate` service; this issue
  settled the remaining decisions and hardened the two unsafe paths. Notes:
  - **Where they run**: a deploy step, not the backend's entrypoint. The
    `migrate` service applies them once per deploy regardless of replica count,
    and a schema change is complete before any code depending on it serves
    traffic. An entrypoint would re-run them per replica and couple every
    restart to a database write.
  - **tsx**: solved in 6.1 by compiling the CLI — `tsc` emits
    `dist/db/migrate-cli.js`, run with plain `node`, so `tsx` stays a
    devDependency and out of the `--omit=dev` runtime image
    (`npm run db:migrate:prod` wraps the same command).
  - **`drizzle/` in the image**: `COPY drizzle ./drizzle` in
    `server/Dockerfile`; `runMigrations` reads `migrationsFolder: "./drizzle"`
    relative to the `/app` WORKDIR.
  - **Concurrency**: `runMigrations` now takes a Postgres advisory lock
    (`pg_try_advisory_lock`) before migrating. Drizzle reads the last applied
    migration *outside* its transaction and takes no lock of its own, so
    concurrent runners all conclude the same migration still needs applying.
    Verified: four concurrent runs against an empty database on the old code
    left three failed (`CREATE SCHEMA`/`CREATE TABLE` races on
    `drizzle.__drizzle_migrations`); with the lock all four exit 0, one applies
    and three wait then no-op, and exactly two `__drizzle_migrations` rows
    exist. Losers wait up to 5 minutes, then fail with a message naming the
    lock rather than hanging the deploy forever. The lock is session-scoped, so
    a killed runner releases it on disconnect.
  - **Failure**: `migrate-cli.ts` catches, prints `Migration failed: …` and
    exits 1 instead of relying on an unhandled top-level-await rejection, and
    `runMigrations` closes its connection in a `finally`. Verified that
    `backend` then stays in `created` (never `running`) and `docker compose up`
    exits 1 — a half-migrated schema never gets served.
  - **Verified** against an empty database (both `0000_many_cable.sql` and
    `0001_sudden_albert_cleary.sql` apply; all five tables plus the `food_lists`
    column and the two partial unique indexes present) and against an
    up-to-date one (clean no-op, still two migration rows, existing rows kept
    across a `down`/`up`). Full stack from `down -v`: migrate exits 0, backend
    healthy, register + login succeed. `server` suite: 70 tests pass — its
    `globalSetup` calls the same `runMigrations`.
- [x] Update `Dockerfile`/`nginx.conf` as needed — deliberately left as is in
  6.2; revisit only if the frontend and backend have to share one origin.
  Notes:
  - `nginx.conf` now reverse-proxies `/api/*` (stripping the prefix, since
    backend routes are registered at the root — `/auth/login`, `/pets`,
    `/health`, ...) to the `backend` compose service, including
    `/api/realtime` with the `Upgrade`/`Connection` headers WebSocket needs.
    `client_max_body_size` raised to 50m to match the backend's own upload
    limit (`MAX_IMAGE_UPLOAD_BYTES`) — nginx's 1MB default would 413 a larger
    image before it ever reached Fastify.
  - `docker-compose.yml`'s `VITE_API_URL` build arg default changed from the
    backend's own public origin to `/api`, a same-origin relative base.
    `src/apiClient.ts`'s `apiWsUrl` was extended to derive `ws(s)://` +
    host from `window.location` when the base is relative, since there's no
    longer an absolute origin to rewrite the scheme of.
  - This closes the `SameSite=Lax` cookie gap `server/src/plugins/auth.ts`
    has: frontend and backend are now one browser-visible origin, so the
    cross-origin case (different registrable domains silently dropping the
    cookie) can't occur through the compose stack any more. `CORS_ORIGIN`
    is kept (still needed for `npm run dev`, where frontend and backend run
    on separate ports with no nginx in front) but is no longer load-bearing
    for the browser path.
  - Not changed: `vite.config.ts`'s PWA `workbox.runtimeCaching` rules still
    target the old `/rest/v1/`/`/storage/v1/object/` Supabase paths and match
    nothing against the new `/api/*` paths — tracked separately as phase 6.5,
    [#122](https://github.com/Rosakai-Labs/pet-ponderings/issues/122).
- [x] [#122](https://github.com/Rosakai-Labs/pet-ponderings/issues/122) —
  Phase 6.5: Update `.env.example` with the new variables (`DATABASE_URL`,
  `JWT_SECRET`, storage path/S3 credentials); remove the old
  `VITE_SUPABASE_*` ones. Notes:
  - The backend variables were already documented in `server/.env.example`;
    the root `.env.example` now only lists `VITE_API_URL` and points at
    `server/.env.example` for the rest instead of duplicating them.
  - Root `Dockerfile`: dropped the unused `VITE_SUPABASE_URL`/
    `VITE_SUPABASE_ANON_KEY` `ARG`/`ENV` lines, fixed the stale "Sliplane"
    comment (deployment target is Coolify), and added a build-time check
    that fails the build when `VITE_API_URL` is empty instead of silently
    baking in `""` (which falls back to `http://localhost:3001` at
    runtime — this was live on `pets.busydays.fi`).
  - `vite.config.ts`: `envPrefix` was already just `'VITE_'` (no
    `SUPABASE_` to drop). Removed the `workbox.runtimeCaching` rules for
    the old `/rest/v1/`/`/storage/v1/object/` Supabase paths — they had
    matched nothing since 5.2/5.3, and there's no equivalent single path
    convention across our own API routes to replace them with (this is
    the behaviour change 5.6 deliberately left out).
  - `README.md` updated to match: the `.env.example`/`Dockerfile`
    paragraphs no longer describe unused Supabase variables, and the
    Coolify section now documents that `VITE_API_URL` must be marked
    **Available at Buildtime** and that a **Redeploy** (not a restart) is
    required for a changed value to reach the bundle.
- [x] Image migration script: `server/scripts/migrateSupabaseStorageImages.ts`
  (see `server/scripts/README.md`). Moves pre-migration flat-shaped
  (`petId/file`) Supabase Storage images into `STORAGE_DIR` under the current
  `petId/entryId/uuid.ext` layout and rewrites `entries.image_paths`
  accordingly; dangling references (object no longer in storage) are cleared
  rather than left unresolvable; storage objects that don't belong to any
  entry are quarantined under `STORAGE_DIR/_unmigrated-orphans/` for manual
  review rather than guessed at. Defaults to a dry-run survey; takes the old
  Supabase project's credentials as CLI flags/a local credentials file, never
  as environment variables. Verified against a seeded local database and a
  stubbed Storage server (migrated/dangling/orphan/already-migrated paths all
  behaved as designed) - still needs to be **run for real** by whoever holds
  the old Supabase project's credentials, against a copy of the production
  database first, with the results spot-checked in the UI (entry list and
  lightbox) before running it against production.
- [ ] Shut down the old Supabase project only once the above has been run
  against production and everything is confirmed working there

## Risks / considerations

- Replacing RLS with application logic requires a careful review so no
  pet/entry authorization check is missed (especially shared pets,
  via the `pet_members` model).
- The realtime + offline-outbox combination is the most fragile part —
  the interplay between WebSocket disconnects and offline sync needs
  thorough testing.
- Image migration: existing images in Supabase Storage need to be moved
  to the new storage location before shutting down the old project. The
  script for this now exists (`server/scripts/migrateSupabaseStorageImages.ts`,
  phase 6) but still needs to be run against production data.
- Running both in parallel (via a feature flag or a separate
  environment) is recommended before fully cutting over to production.
