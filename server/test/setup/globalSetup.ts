import postgres from "postgres"
import { runMigrations } from "../../src/db/migrate.js"

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:5432/pet_ponderings_test"

const SAFE_DATABASE_NAME = /^[a-zA-Z_][a-zA-Z0-9_]*$/

export default async function globalSetup() {
  const url = new URL(TEST_DATABASE_URL)
  const databaseName = url.pathname.replace(/^\//, "")
  if (!SAFE_DATABASE_NAME.test(databaseName)) {
    throw new Error(`Refusing to use unsafe TEST_DATABASE_URL database name: "${databaseName}"`)
  }

  const adminUrl = new URL(TEST_DATABASE_URL)
  adminUrl.pathname = "/postgres"

  const admin = postgres(adminUrl.toString(), { max: 1 })
  try {
    const existing = await admin`select 1 from pg_database where datname = ${databaseName}`
    if (existing.length === 0) {
      await admin.unsafe(`CREATE DATABASE "${databaseName}"`)
    }
  } finally {
    await admin.end()
  }

  await runMigrations(TEST_DATABASE_URL)
}
