import { drizzle } from "drizzle-orm/postgres-js"
import { migrate } from "drizzle-orm/postgres-js/migrator"
import postgres from "postgres"

// Arbitrary, but it has to be the same value in every deployment for the lock
// to mean anything. Advisory locks have their own namespace, so this cannot
// collide with a lock Postgres takes on a table or row.
const MIGRATION_LOCK_KEY = 8_142_355

// How long to wait for another runner to finish before giving up. Long enough
// for a real migration to run, short enough that a stuck holder fails the
// deploy instead of hanging it forever.
const LOCK_TIMEOUT_MS = 5 * 60_000
const LOCK_POLL_INTERVAL_MS = 1_000

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Serializes concurrent migration runs (two replicas rolled out together, a
 * retried deploy overlapping the previous one).
 *
 * Drizzle reads the last applied migration *outside* its transaction and takes
 * no lock of its own, so two runners starting together both conclude the same
 * migration still needs applying. On an empty database they each insert a
 * `__drizzle_migrations` row; against an existing one the loser fails on
 * whatever is not idempotent - e.g. `ALTER TABLE "food_guide" ADD COLUMN
 * "food_lists"` in 0001_sudden_albert_cleary.sql, which has no IF NOT EXISTS.
 *
 * The lock is session-scoped, so a runner that crashes or is killed releases it
 * as soon as its connection drops - no stale lock to clear by hand.
 */
const acquireMigrationLock = async (client: postgres.Sql) => {
  const deadline = Date.now() + LOCK_TIMEOUT_MS
  let announcedWait = false

  for (;;) {
    const [row] = await client<{ acquired: boolean }[]>`
      select pg_try_advisory_lock(${MIGRATION_LOCK_KEY}::bigint) as acquired
    `
    if (row?.acquired) return

    if (Date.now() >= deadline) {
      throw new Error(
        `Timed out after ${LOCK_TIMEOUT_MS / 1000}s waiting for the migration advisory lock ` +
          `(${MIGRATION_LOCK_KEY}). Another migration run is holding it, or an earlier one is ` +
          `stuck - check for a running migrate container before retrying.`,
      )
    }

    if (!announcedWait) {
      console.log("Another migration run holds the lock; waiting for it to finish...")
      announcedWait = true
    }
    await sleep(LOCK_POLL_INTERVAL_MS)
  }
}

export const runMigrations = async (databaseUrl: string) => {
  // max: 1 keeps the lock and the migrations on the same session: an advisory
  // lock belongs to the connection that took it, and Drizzle's migration
  // transaction has to run on that one.
  const migrationClient = postgres(databaseUrl, { max: 1, onnotice: () => {} })
  try {
    await acquireMigrationLock(migrationClient)
    await migrate(drizzle(migrationClient), { migrationsFolder: "./drizzle" })
  } finally {
    // Also on failure: ending the session drops the advisory lock with it, and
    // leaves no open socket keeping the process alive.
    await migrationClient.end()
  }
}
