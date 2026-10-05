# pet-ponderings backend

Fastify + TypeScript + Drizzle ORM backend. The frontend talks to this
backend: REST through `src/apiClient.ts` and realtime through
`src/realtimeClient.ts` (only offline sync is still open). The endpoints can
of course still be exercised directly with HTTP calls when developing or
debugging.

## Development

```bash
cd server
cp .env.example .env   # fill in DATABASE_URL and JWT_SECRET
npm install
npm run db:migrate     # runs the Drizzle migrations against the target database
npm run dev             # starts the server at http://localhost:3001
```

## Endpoints

- `GET /health` — health check
- `POST /auth/register` — `{ email, password }`
- `POST /auth/login` — `{ email, password }`
- `POST /auth/logout`
- `POST /auth/reset-password` — `{ email }` starts the reset, `{ token, password }`
  changes the password
- `GET /auth/session` — returns the logged-in user based on the cookie
  (`{ user: null }` if not logged in)
- `GET /auth/me` — like `/auth/session`, but requires a login (401 if absent)

The login is stored as a JWT in an httpOnly cookie (`pp_session`).

### Pets, memberships, entries and the food guide

Every route below requires a login. Pet-specific routes additionally check the
caller's membership/role on each request (`src/plugins/petAuth.ts`,
`src/lib/petAccess.ts`) at the application level. The roles are `owner`,
`editor` and `viewer`; `owner`/`editor` may edit, all members may read, and
only an `owner` manages memberships.

- `GET /pets` — the caller's accepted pets
- `POST /pets` — `{ name, species, memberEmails? }`, creates the pet, makes the
  caller an accepted owner and adds the `memberEmails` addresses as pending
  invitations (with the `owner` role)
- `GET /pets/:petId` — 404 if the caller is not a member
- `PATCH /pets/:petId` — `{ name?, species? }`, `owner` only
- `DELETE /pets/:petId` — `owner` only
- `POST /pet-memberships/claim` — attaches pending email invitations to the
  caller's account when the caller's own email matches; the frontend calls
  this when loading pets (`src/App.tsx`)
- `GET /pets/:petId/members` — the member list
- `POST /pets/:petId/members` — `{ email, role? }` (defaults to `viewer`),
  `owner` only; 409 if that email is already a member
- `PATCH /pets/:petId/members/:memberId` — `{ role }`, `owner` only; 409 if the
  change would leave the pet without a single accepted owner
- `DELETE /pets/:petId/members/:memberId` — `owner` only, same 409 guard
- `GET /pets/:petId/entries` — entries by date (newest first)
- `POST /pets/:petId/entries` — requires the `owner`/`editor` role
- `GET /pets/:petId/entries/:entryId`
- `PATCH /pets/:petId/entries/:entryId` — requires the `owner`/`editor` role
- `DELETE /pets/:petId/entries/:entryId` — requires the `owner`/`editor` role
- `GET /pets/:petId/food-guide` — `{ foodGuide: null }` if nothing is stored yet
- `PUT /pets/:petId/food-guide` — `{ content, foodLists }` (upsert), requires the
  `owner`/`editor` role

### Entry images

Images are stored at the paths `<petId>/<entryId>/<uuid>.<extension>`, either
on disk under the `STORAGE_DIR` directory (`STORAGE_PROVIDER=local`, the
default — a Docker volume in production) or in a Backblaze B2 bucket
(`STORAGE_PROVIDER=b2`; see "Storing images in Backblaze B2" below). The
allowed types are `image/jpeg`,
`image/png`, `image/webp` and `image/gif`, the size limit is 50MiB and there
is a maximum of 3 images per entry. The type is determined from the uploaded
file's actual bytes (magic bytes,
`src/lib/imageStorage.ts#sniffImageMimeType`), not from the client-declared
Content-Type, which can always be forged.

- `POST /pets/:petId/entries/:entryId/images` — `multipart/form-data`,
  field `file`; requires the `owner`/`editor` role. Returns
  `{ entry, path, url }`, where `url` is an immediately usable signed link.
- `GET /pets/:petId/entries/:entryId/images/signed-url?path=...` — returns a
  fresh `{ url }` for an existing path belonging to that entry (valid for one
  hour, see `src/lib/imageSigning.ts`); this is what the frontend's
  `resolveStorageImageUrl.ts` calls
- `DELETE /pets/:petId/entries/:entryId/images` — `{ path }`, requires the
  `owner`/`editor` role; deletes the file from disk and the path from the
  `imagePaths` list
- `GET /storage/image?path=&expires=&signature=` — the public (no login) serving
  route for signed links; the HMAC is computed with `JWT_SECRET` and the link
  expires automatically

The reset token is never logged or stored in plain text anywhere — only its
bcrypt hash reaches the database. Reset emails are delivered via
[Brevo](https://www.brevo.com) (`BREVO_API_KEY`, `EMAIL_FROM`); the link points
back at `CORS_ORIGIN` with a `reset_token` query parameter. For local
development and tests, `EXPOSE_PASSWORD_RESET_TOKEN=true` skips the email and
makes the `/auth/reset-password` response echo the token back to the caller
instead. Keep this turned off in production.

### Realtime

`GET /realtime` is a WebSocket endpoint (it requires a login with the same
`pp_session` cookie as the other routes — an unauthenticated connection is
rejected with a 401 already at the handshake stage). Once the connection is
open, the client joins and leaves per-pet rooms with these messages:

```json
{ "type": "join", "petId": "<uuid>" }
{ "type": "leave", "petId": "<uuid>" }
```

A `join` is answered with `{ "type": "joined", "petId": ... }` if the caller is a
member of that pet, otherwise with
`{ "type": "error", "message": ..., "petId": ... }`.
Room members are sent `{ "type": "change", "table": ..., "petId": ... }`
whenever that pet's `entries`, `pets`, `pet_members` or `food_guide` rows change
(it does not include the data itself — after receiving the message the client
fetches fresh data with an ordinary REST call). Implementation: `server/src/realtime/rooms.ts` (the room
registry and broadcast) and `server/src/realtime/websocket.ts` (connection
authentication and the join protocol).

The frontend side of this is in place: `src/realtimeClient.ts` holds one
shared socket per tab with ref-counted per-pet rooms and reconnect/backoff
(exponential with jitter, rejoining its rooms on reconnect), and components
subscribe through the `src/hooks/useRealtimeChange.ts` hook.

### Push notifications

A background job (`server/src/jobs/poopReminderJob.ts`) checks every 15
minutes whether a cat's (24h) or dog's (48h) most recent `hasPooped` entry is
overdue, and if so sends a Web Push notification to every accepted member of
that pet — this is what reaches the phone even when the app itself is fully
closed, unlike the in-app reminder banner (`PoopReminderBanner.tsx`), which
can only fire while a page is open to run its JS.

Requires a VAPID keypair. Generate one with:

```bash
npx web-push generate-vapid-keys
```

Set `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` from the output (`VAPID_SUBJECT`
can stay as the default `mailto:` address). Leaving them empty disables push
notifications entirely — the job and the `/push/subscribe` routes both no-op,
and the frontend's "enable notifications" button in Settings hides itself
(it reads the public key from `GET /push/public-key`, so nothing needs to be
duplicated as a frontend env var).

Subscriptions are stored in the `push_subscriptions` table and removed
automatically once the push service reports one as gone (a 404/410 response,
e.g. after the app is uninstalled or notification permission is revoked).

## Docker

`server/Dockerfile` is multi-stage: the build stage runs `npm ci` +
`npm run build` (tsc), and the runtime stage installs production dependencies
only (`npm ci --omit=dev`) and copies the finished `dist/`. The process runs as
the `node` user (uid 1000), not as root.

```bash
cd server
docker build -t pet-ponderings-server .
docker network create pet-ponderings-net          # once, unless the DB is external
docker run -d --name pet-ponderings-db \
  --network pet-ponderings-net \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=pet_ponderings \
  postgres:16-alpine
docker run -d --name pet-ponderings-server \
  --network pet-ponderings-net \
  -p 3001:3001 \
  -v pet-ponderings-uploads:/app/uploads \
  -e DATABASE_URL=postgres://postgres:postgres@pet-ponderings-db:5432/pet_ponderings \
  -e JWT_SECRET=<at-least-16-characters> \
  -e BREVO_API_KEY=<brevo-api-key> \
  -e CORS_ORIGIN=https://frontend-dev-pets.busydays.fi \
  -e COOKIE_SECURE=true \
  pet-ponderings-server
```

A fresh database has no tables yet, but the entrypoint applies migrations
before the server starts (see "Migrations" below) — no separate step needed.

### Reaching the database (`DATABASE_URL`)

The host in `DATABASE_URL` has to be resolvable **from inside the container**, and
`docker run` gives you no name resolution for free: on the default bridge
network a container cannot resolve any other container's name. Pick one:

- **Its own network** (as above): create a user-defined network, put the database
  and the backend on it, and use the *container* name as the host —
  `postgres://...@pet-ponderings-db:5432/...`. Docker's embedded DNS resolves
  container names only on user-defined networks, never on the default bridge.
- **An external / managed database:** use its real DNS name or IP, e.g.
  `postgres://user:pass@db.example.com:5432/pet_ponderings`. No `--network`
  needed. A database on the Docker host itself is `host.docker.internal` on
  Docker Desktop, and needs
  `--add-host=host.docker.internal:host-gateway` on Linux.

Getting this wrong is not a startup failure: `src/index.ts` connects lazily, so
the container starts, `GET /health` returns `{"status":"ok"}` and the
`HEALTHCHECK` reports *healthy* — and then the first request that touches the
database returns a 500 with `getaddrinfo ENOTFOUND <host>` in the logs. Check
with a real query, not with `/health`:

```bash
curl -X POST http://localhost:3001/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"smoke@example.com","password":"password123"}'
```

### Port

`EXPOSE 3001` matches the `PORT` default in `src/env.ts`. `PORT` also works as a
runtime override — the image's `HEALTHCHECK` follows it too. There is no `HOST`
variable and none is needed: `src/index.ts` already listens on `0.0.0.0`.

### Image storage on disk (`STORAGE_DIR`)

Entry images are written to disk (`src/lib/imageStorage.ts`), not to the
database. The image sets `STORAGE_DIR=/app/uploads` and declares it as a
`VOLUME`, **but you still have to remember to mount it** — without a persistent
volume every user-uploaded image is lost on each redeploy. A named volume (as
above) or a bind mount will do; a bind mount has to be writable by uid 1000, or
saving images fails.

### Storing images in Backblaze B2

Set `STORAGE_PROVIDER=b2` to store entry images in a Backblaze B2 bucket
instead of on local disk, through B2's S3-compatible API
(`@aws-sdk/client-s3`, see `src/lib/imageStorage.ts`). This removes the
"mount a volume or lose images on redeploy" concern above entirely, since
nothing is written to the container's filesystem.

1. In the [Backblaze B2 console](https://secure.backblaze.com/b2_buckets.htm),
   create a bucket (Private is fine — the app serves images through its own
   signed URLs, see below, not B2's public bucket URLs).
2. Open the bucket and note its **Endpoint**, e.g.
   `https://s3.us-west-004.backblazeb2.com`. `B2_ENDPOINT` is that full URL;
   `B2_REGION` is just the region segment (`us-west-004` in this example).
3. Under **App Keys**, create a new application key scoped to that bucket
   with **Read and Write** access. `B2_KEY_ID` is its `keyID`,
   `B2_APPLICATION_KEY` is its `applicationKey` — the latter is shown only
   once, so store it in your secrets manager (or Coolify/host env vars)
   immediately.
4. Set the five env vars on the backend (`STORAGE_PROVIDER=b2`,
   `B2_ENDPOINT`, `B2_REGION`, `B2_BUCKET`, `B2_KEY_ID`,
   `B2_APPLICATION_KEY` — see `.env.example`). `env.ts` fails fast at startup
   if any of them is missing while `STORAGE_PROVIDER=b2`.

Nothing else changes: `/storage/image` still serves images through the app's
own HMAC-signed URLs (`src/lib/imageSigning.ts`) rather than B2's own public
URLs, so B2 credentials never reach the browser and existing signed links,
the upload/list/delete endpoints and the frontend all keep working unchanged.
Switching `STORAGE_PROVIDER` does not migrate already-uploaded files between
backends — do that manually (e.g. `b2 sync` from `STORAGE_DIR` into the
bucket) before flipping the switch in production.

### Migrations

`npm run db:migrate` uses `tsx`, which is a devDependency and therefore not
included in the runtime image. `tsc` compiles the migration CLI as well, so in
production the migrations are run from the same image without `tsx`:

```bash
docker run --rm \
  --network pet-ponderings-net \
  -e DATABASE_URL=postgres://postgres:postgres@pet-ponderings-db:5432/pet_ponderings \
  -e JWT_SECRET=<same-as-on-the-server> \
  -e BREVO_API_KEY=<same-as-on-the-server> \
  pet-ponderings-server npm run db:migrate:prod
```

The same host rule as above applies — drop `--network` for an external database.
Unlike the server, this command surfaces an unreachable host immediately: it
prints `Migration failed: ...` and exits `1`.

`src/db/migrate.ts` reads the SQL migrations from `./drizzle` relative to the
working directory, so the `drizzle/` directory is copied into the image.

You do not normally have to do this by hand: `docker-entrypoint.sh` runs the
same command on every container start (unless `RUN_MIGRATIONS=false`), and the
server only starts serving once it has exited successfully.

**Concurrency.** `runMigrations` takes a Postgres advisory lock before applying
anything, so two runners started together (two replicas, or a retried deploy
overlapping the previous one) can never migrate at the same time. Drizzle reads
the last applied migration outside its own transaction and takes no lock itself,
so without this both runners decide the same migration still needs applying and
the loser fails on whatever isn't idempotent. Runners that lose the race wait
(up to 5 minutes, then fail with a clear message) and then find nothing to do.
The lock is session-scoped: a killed runner releases it when its connection
drops, so there is never a stale lock to clear by hand.

**Failures.** A failed migration prints `Migration failed: ...` and exits `1`
(after the retries `docker-entrypoint.sh` performs while waiting for Postgres
to accept connections) — the container never execs its `CMD`, so a deploy
stops instead of bringing a backend up against a half-migrated schema.

### Health check

The `HEALTHCHECK` calls `GET /health` every 30 s (with a 10 s start period) and
requires `{"status":"ok"}` in response. Check the status with
`docker inspect --format '{{.State.Health.Status}}' pet-ponderings-server`.

## Tests

```bash
npm test
```

The tests run the Drizzle migrations against a separate `pet_ponderings_test`
database (the default, overridable with the `TEST_DATABASE_URL` variable) and
truncate the tables after each test. Requires the same local Postgres as
`db:migrate`.

## Schema

`src/db/schema.ts` contains the Drizzle schema for the `users`, `pets`,
`pet_members`, `entries`, `food_guide` and `push_subscriptions` tables.
