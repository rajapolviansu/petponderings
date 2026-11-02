import { sql } from "drizzle-orm"
import { afterEach } from "vitest"
import { db } from "../../src/db/client.js"

afterEach(async () => {
  await db.execute(sql`truncate table entries, food_guide, pets, users restart identity cascade`)
})
