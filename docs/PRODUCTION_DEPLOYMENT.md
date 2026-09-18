# Production Go-Live Runbook — Coolify

## Context

The migration off Supabase onto the in-house stack (Fastify + Drizzle + Postgres backend, nginx-fronted Vite frontend) is **code-complete**: `docker-entrypoint.sh` runs migrations automatically, `server/src/env.ts` validates all production config at startup, Backblaze B2 image storage just landed (PR #156), and a repo-wide grep confirms zero remaining Supabase references (the `supabase/` directory and `docs/SUPABASE_MIGRATION_PLAN.md` are already deleted).

The only thing left is issue [#124](https://github.com/Rosakai-Labs/pet-ponderings/issues/124) ("Phase 6.7: Shut down the old Supabase project") — the single open issue in the repo. It's deliberately left open until "a working production deployment to verify against" exists, and its checklist is effectively the go-live plan already. Two lines in that issue are now stale (email delivery via Brevo is implemented; the `supabase/` dir is already gone) — this runbook calls that out explicitly so the close-out comment corrects the record instead of silently ignoring it.

**Scope**: this is a deployment/configuration/verification runbook — no application code changes. Some known gaps (no CI, `/health` not checking DB connectivity, no rate limiting, no connection pooling config) are called out at the end as risks to watch, not fixed here. **Production image storage is Backblaze B2**, not a local volume.

This runbook is meant to be executed by whoever operates the Coolify/Backblaze/Brevo dashboards — none of these steps can be automated from the repo itself.

## Phase 0 — Decisions & accounts to set up first

1. **Domains** (under a domain you control, e.g. `busydays.fi`): a frontend FQDN (`pets.busydays.fi`) and a **distinct** backend FQDN (e.g. `api.pets.busydays.fi`). Coolify/Traefik routes by Host header per-resource, not by path — they must be different hostnames.
2. **JWT_SECRET**: generate fresh, e.g. `openssl rand -base64 48` (well over the 16-char minimum in `server/src/env.ts`). Never reuse a dev value. Store a copy outside Coolify too (password manager/vault).
3. **Postgres**: decide Coolify-managed vs. external managed now (affects Phase 1 order). Note host/port/db/user/password and whether the provider requires `?sslmode=require`.
4. **Backblaze B2**: create a private bucket dedicated to this app. Record `B2_ENDPOINT` (bucket's Endpoint URL), `B2_REGION` (the region segment of that URL), `B2_BUCKET`, and from a new Read+Write application key scoped to that bucket: `B2_KEY_ID` and `B2_APPLICATION_KEY` (shown once — save immediately).
5. **Brevo**: confirm/verify the sending domain used in `EMAIL_FROM` (default `Pet Ponderings <pets@busydays.fi>`) in Brevo's Senders/Domains (SPF/DKIM for deliverability), and generate a transactional `BREVO_API_KEY`.
6. **CORS_ORIGIN**: fix the exact value now — `https://pets.busydays.fi` (scheme + host, no trailing slash/path). This is also where password-reset email links point.
7. Confirm which branch (e.g. `main`) Coolify deploys from and that it has repo access.

## Phase 1 — Postgres resource

Create the Postgres resource/instance decided in Phase 0.3, create the app database + user, assemble `DATABASE_URL=postgres://<user>:<password>@<host>:<port>/<db>` (append `?sslmode=require` if required). No manual schema step needed — the backend's entrypoint migrates on first boot.

## Phase 2 — Backend Coolify resource

Separate resource, `server/Dockerfile` as build, build context `server/`, proxied container port `3001`.

Runtime env vars (not build args — this Dockerfile takes none):
- `DATABASE_URL`, `JWT_SECRET` — from Phases 0–1
- `COOKIE_SECURE=true` — literal string `"true"`, mandatory in prod
- `CORS_ORIGIN=https://pets.busydays.fi`
- `STORAGE_PROVIDER=b2` + all five `B2_*` vars — `env.ts` refuses to start (fails fast) if any is missing
- `EXPOSE_PASSWORD_RESET_TOKEN=false` (or omit — default is already false; never `true`)
- `BREVO_API_KEY` — required now that reset-token exposure is off
- `EMAIL_FROM` — must match the domain/sender verified in Brevo
- Leave `PORT` and `RUN_MIGRATIONS` at defaults (3001, `true`)

Don't bother attaching a volume at `/app/uploads` — irrelevant under `STORAGE_PROVIDER=b2`. Assign this resource's public FQDN (Phase 4) before wiring the frontend's `BACKEND_URL` in Phase 3, to avoid pointing at a value that might still change.

## Phase 3 — Frontend Coolify resource

Separate resource, root `Dockerfile`, build context repo root, proxied container port `80`.

- **Build argument** (not a runtime env var — check Coolify's Build Args section specifically, or the `ARG VITE_API_URL` guard fails the build): `VITE_API_URL=/api` (keep relative/same-origin; an absolute URL would reopen CORS/cookie `SameSite` questions that are out of scope here).
- **Runtime env vars** (envsubst'd into nginx at container start — changeable without a rebuild, just a restart):
  - `BACKEND_URL=https://api.pets.busydays.fi` (scheme included, no trailing path)
  - `BACKEND_HOST=api.pets.busydays.fi` (same host, no scheme/path — becomes the `Host` header Traefik routes on; a mismatch with the backend's actual bound domain 404s every `/api/*` call while the backend itself reports healthy)

Keep `BACKEND_URL`'s hostname and `BACKEND_HOST` in sync always; nginx resolves `BACKEND_URL` once at container start, so a change needs a frontend container restart, not just a backend redeploy.

## Phase 4 — DNS and TLS

1. Point `pets.busydays.fi` and `api.pets.busydays.fi` (A/AAAA/CNAME as appropriate) at the Coolify host's ingress IP — both resources sit behind the same Traefik instance, dispatched by Host header.
2. Bind each domain to its matching Coolify resource.
3. Let Coolify/Traefik provision TLS (Let's Encrypt) for both; confirm both serve valid HTTPS before deploying — a broken backend cert breaks nginx's outbound `proxy_pass https://...` client-side TLS handshake too.
4. Confirm DNS has actually propagated (`dig`/`nslookup` from outside the host) before deploying, to avoid chasing phantom deploy failures.

## Phase 5 — First deploys (backend, then frontend)

1. **Deploy the backend first.** Watch logs: the entrypoint retries up to 10×/3s waiting for Postgres (normal on a fresh DB), then runs migrations, then execs the server. If it exhausts retries and exits 1, recheck `DATABASE_URL` against Phase 1.
2. **Verify the backend directly, before the frontend exists:**
   - `GET https://api.pets.busydays.fi/health` → `{"status":"ok"}` (proves the process is up — **not** that the DB is reachable; `/health` doesn't check that).
   - The real gate — a request that actually touches Postgres:
     ```
     curl -i -X POST https://api.pets.busydays.fi/auth/register \
       -H 'Content-Type: application/json' \
       -d '{"email":"smoke-test@yourdomain.example","password":"password123"}'
     ```
     Expect 2xx with `Set-Cookie: pp_session=...; Secure` (confirms `COOKIE_SECURE=true` took effect and `DATABASE_URL` actually works, not just that it's set).
3. **Deploy the frontend** once the backend is verified live. Confirm the build log shows the `VITE_API_URL` guard passing. Load `https://pets.busydays.fi`, open devtools Network tab, confirm `/api/*` calls return real JSON (401/200) from the same origin — a 404 specifically here means `BACKEND_HOST` doesn't exactly match the backend's bound domain (Phase 3 vs. Phase 4.2); fix and restart the frontend container (not the backend).

## Phase 6 — Full functional verification (this is issue #124's checklist, made concrete)

Run all of these against the live site, using two real, controllable email addresses (a second one is needed for the invite test):

1. **Register / log in / log out** via the UI; confirm `GET /auth/session` returns `{"user": null}` after logout.
2. **Password reset, end-to-end by email** (corrects the issue's stale "email isn't implemented" line): trigger `POST /auth/reset-password`, confirm a real email arrives from the verified Brevo sender with a `https://pets.busydays.fi/...?reset_token=...` link, complete the reset, confirm old password stops working. Also check Brevo's own delivery log — an accepted-then-bounced send would look fine at the API layer but never reach an inbox.
3. **Pets/entries CRUD, image upload/view/delete, food guide**: create/edit/delete a pet and an entry; upload an image and confirm it renders back (this round-trips through B2, so a successful view is the real proof B2 credentials are wired correctly, not just that upload returned 200); delete the image; edit and reload the food guide to confirm persistence.
4. **Shared pets — invite + claim**: invite a second email as a pet member, register that exact address, confirm the pending membership auto-attaches on first load (`POST /pet-memberships/claim`, called by the frontend automatically); confirm role-based permissions (e.g. `viewer` can't edit).
5. **Realtime across two sessions**: two browser windows/sessions on the same pet; a change in one appears in the other without refresh; confirm the WebSocket stays open well past ~60s (proves `proxy_read_timeout 3600s` and the Upgrade/Connection header forwarding survive the full nginx→Traefik→backend chain).
6. **Offline outbox**: go offline in devtools, make a change, go back online, confirm it syncs.
7. **Printable vet report**: renders with real data, including any referenced images (same signed-URL/B2 path).
8. **Re-confirm the security flags directly** (not from memory): `EXPOSE_PASSWORD_RESET_TOKEN` is false/unset in Coolify's env UI, and a fresh login's `Set-Cookie` header actually carries `Secure`.
9. Note in the close-out comment that #123 (old image migration) was already closed prior to this, and that the `supabase/` dir / migration-plan doc lines in #124 are moot (both already deleted, confirmed by repo grep) — correcting the record rather than silently skipping them.

## Phase 7 — Export the old Supabase project (before anything destructive)

Only after Phase 6 passes fully.

1. Full schema+data SQL dump (Supabase's own export, or `pg_dump` against its connection string).
2. Storage objects export (download every bucket's files) — an independent safety net, not reliant solely on "#123 already migrated them."
3. Store both outside the Supabase project and outside this deployment (dated, clearly labeled "pre-shutdown final export"); spot-check the dump has expected tables/rows and a sample of exported images opens correctly.
4. Record where the export lives (e.g. in the #124 close-out comment).

## Phase 8 — Retire Supabase and close #124 (irreversible — do last)

1. Re-confirm Phase 6 passed and Phase 7's export is verified non-empty, stored safely.
2. Pause (preferred if it fits, cheaper to reverse) or delete the Supabase project.
3. Close issue #124 with a comment: which checklist items were verified in production, the two stale-line corrections (Brevo email works; `supabase/`/migration-plan doc already removed), where the Phase 7 export is stored, and whether the project was paused or deleted.

## Operational risks to watch post-launch

Not fixed by this runbook, but worth tracking as separate follow-ups once live:

- No documented Postgres backup/restore strategy for the new production database.
- No connection pooling or explicit SSL config on the backend's DB client (`server/src/db/client.ts`) — watch connection counts as usage grows.
- `GET /health` doesn't check DB connectivity — after any future credential rotation or redeploy, re-run the Phase 5.2-style `POST /auth/register` smoke test rather than trusting `/health` alone.

## Verification

Success is Phase 6 passing end-to-end against `https://pets.busydays.fi` / `https://api.pets.busydays.fi`, followed by Phase 7's export and Phase 8's close-out of #124.

## Reference files

- `Dockerfile`, `nginx.conf.template` — frontend image/proxy behavior
- `server/Dockerfile`, `server/docker-entrypoint.sh` — backend image/migration-on-boot behavior
- `server/src/env.ts` — authoritative list of required/validated production env vars
- `server/README.md` — existing operational detail (DNS-inside-containers gotchas, B2 setup steps, migration locking)
- GitHub issue #124 — the checklist this runbook executes and closes
