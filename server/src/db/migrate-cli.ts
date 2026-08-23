import { env } from "../env.js"
import { runMigrations } from "./migrate.js"

try {
  await runMigrations(env.DATABASE_URL)
  console.log("Migrations applied.")
} catch (error) {
  // Fail loudly and non-zero: docker-compose.yml gates `backend` on this
  // container's exit code (service_completed_successfully), so the deploy has
  // to stop here rather than start a backend against a half-migrated schema.
  // A top-level await rejection would already exit 1, but only after an
  // "unhandled rejection" trace that reads like a crash rather than a verdict.
  console.error("Migration failed:", error)
  process.exit(1)
}
