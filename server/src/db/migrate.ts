import { drizzle } from "drizzle-orm/postgres-js"
import { migrate } from "drizzle-orm/postgres-js/migrator"
import postgres from "postgres"

export const runMigrations = async (databaseUrl: string) => {
  const migrationClient = postgres(databaseUrl, { max: 1, onnotice: () => {} })
  await migrate(drizzle(migrationClient), { migrationsFolder: "./drizzle" })
  await migrationClient.end()
}
