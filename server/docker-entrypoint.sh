#!/bin/sh
# Applies the Drizzle migrations, then hands off to the container's command.
#
# Why this exists: docker-compose.yml gates `backend` on a one-shot `migrate`
# service, but a standalone Coolify resource has no such sibling — and a fresh
# database with no tables fails the very first login on a missing "users"
# relation. Running them here means "deploy the backend" is a single action in
# every environment.
#
# Running twice is safe: runMigrations() takes a Postgres advisory lock and
# Drizzle skips what is already applied (src/db/migrate.ts), so the compose
# stack's `migrate` service and this entrypoint cannot corrupt each other's
# work — the second run is a no-op.
set -e

if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  # A fresh Coolify deploy often starts this container before Postgres accepts
  # connections. Retrying beats exiting non-zero and letting the orchestrator
  # restart-loop the whole image, which reads like a failed deploy.
  attempts="${MIGRATION_ATTEMPTS:-10}"
  delay="${MIGRATION_RETRY_DELAY:-3}"
  n=1

  while :; do
    if node dist/db/migrate-cli.js; then
      break
    fi

    if [ "$n" -ge "$attempts" ]; then
      echo "Migrations failed after $n attempt(s); refusing to start the server." >&2
      exit 1
    fi

    echo "Migration attempt $n/$attempts failed; retrying in ${delay}s..." >&2
    n=$((n + 1))
    sleep "$delay"
  done
else
  # Opt out when migrations are applied by something else (a Coolify
  # pre-deployment command, a manual run, or a replica that must not migrate).
  echo "RUN_MIGRATIONS is not \"true\" — skipping migrations."
fi

exec "$@"
