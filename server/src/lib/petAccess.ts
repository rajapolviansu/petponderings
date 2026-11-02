import { and, eq } from "drizzle-orm"
import { db } from "../db/client.js"
import { pets } from "../db/schema.js"

type DbOrTx = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0]

/** A pet belongs to exactly one user: the one who created it. */
export const isPetOwner = async (userId: string, petId: string, executor: DbOrTx = db): Promise<boolean> => {
  const pet = await executor.query.pets.findFirst({ where: and(eq(pets.id, petId), eq(pets.createdBy, userId)) })
  return Boolean(pet)
}
