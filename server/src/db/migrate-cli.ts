import { env } from "../env.js"
import { runMigrations } from "./migrate.js"

await runMigrations(env.DATABASE_URL)

console.log("Migrations applied.")
