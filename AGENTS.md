# AGENTS.md

## Cursor Cloud specific instructions

Aamos (`agama-tracker`) is a client-side React + TypeScript + Vite SPA. There is
no custom backend — the app talks directly to **Supabase** (Auth, Postgres,
Storage, Realtime). For end-to-end work you run the Vite dev server against a
**local Supabase stack** (Docker-based).

Dependency install (`npm install`) is handled by the startup update script. The
notes below are the non-obvious bits for running things.

### Services

| Service | Run command | Notes |
|---|---|---|
| Frontend (Vite dev) | `npm run dev -- --host 127.0.0.1 --port 5173` | App on `http://127.0.0.1:5173`. |
| Local Supabase | `supabase start` | API `http://127.0.0.1:54321`, Studio `54323`, DB `54322`. Requires Docker daemon running. |

### Starting the backend (Docker has no systemd here)

Docker and the Supabase CLI are already installed in the VM image, but there is
no init system, so the daemon must be started manually each session:

```bash
sudo dockerd            # run in a background terminal/tmux; leave it running
sudo chmod 666 /var/run/docker.sock   # so the supabase CLI (user: ubuntu) can use docker
supabase start          # run from /workspace; brings up the full stack
```

Docker is configured for this environment with the `fuse-overlayfs` storage
driver, `containerd-snapshotter` disabled, and `iptables-legacy` (already set in
`/etc/docker/daemon.json` and alternatives) — don't change these or the daemon
won't start.

### `.env` (required for the app to reach Supabase; gitignored)

The local Supabase keys are deterministic. Create `/workspace/.env`:

```env
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0
VITE_SUPABASE_IMAGE_BUCKET=entry_images
```

Run `supabase status` to confirm/refresh keys if they ever differ. Restart
`npm run dev` after changing `.env` (Vite only reads env at startup).

### Database / migrations gotchas

- The repo's original migrations only *ensure/add* individual columns and assume
  a base `public.entries` table already exists. `supabase/migrations/20260403100000_create_entries_base_table.sql`
  bootstraps that base table so a fresh DB can apply the full history. Don't
  remove it or `supabase start` / `supabase db reset` will fail on a clean DB.
- `supabase/seed.sql` is **local-only** (runs on `supabase start`/`supabase db reset`).
  It grants `public` DML to the `anon`/`authenticated`/`service_role` API roles
  (hosted Supabase does this automatically; the local stack does not, which
  otherwise causes "permission denied for table ..." in the app), creates the
  `entry_images` storage bucket, and creates the test user below.
- `supabase db reset` re-applies all migrations + seed; use it to get a clean DB.

### Test login (seeded for local dev)

- Email: `tester@aamos.test`
- Password: `aamos-test-123`

The app has no sign-up UI (login only), so use this seeded account.

### Lint / test / build

- Lint: there is **no** lint script/config in this repo (`package.json` has only
  `dev`, `build`, `preview`, `test`, `test:watch`). `npm run build` runs
  `tsc -b` and acts as the type-check gate.
- Test: `npm test` (Vitest; uses a mocked Supabase client, so it needs **no**
  running backend).
- Build: `npm run build`.
