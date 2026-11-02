import { eq } from "drizzle-orm"
import type { FastifyInstance } from "fastify"
import { z } from "zod"
import { db } from "../db/client.js"
import { pets } from "../db/schema.js"
import { requireAuth } from "../plugins/auth.js"
import { requirePetOwner } from "../plugins/petAuth.js"
import { broadcastToPetRoom } from "../realtime/rooms.js"

export const PET_SPECIES = ["lizard", "cat", "dog", "parrot", "snake", "rat", "hamster", "other"] as const

/**
 * Normalizes to the parsed numeric value (not the raw input) before
 * stringifying for storage, so a value that clears validation is guaranteed
 * to be the same value written to the `numeric` column — a string like
 * "0x10" or "" is coercible by Number() but is not what gets persisted if
 * the raw string were kept as-is.
 */
const ageInput = z
  .union([z.string(), z.number()])
  .transform((value) => (typeof value === "number" ? value : Number(value)))
  .refine((value) => Number.isFinite(value) && value >= 0, {
    message: "Age must be a non-negative number",
  })
  .transform((value) => String(value))

const breedInput = z
  .string()
  .trim()
  .max(100)
  .optional()
  .transform((value) => (value ? value : undefined))

const notesInput = z
  .string()
  .trim()
  .max(2000)
  .optional()
  .transform((value) => (value ? value : undefined))

/**
 * Update-only variants that additionally accept `null` (and treat a blank
 * string the same way) to mean "clear this field", distinct from the field
 * being left out of the request body entirely, which means "leave it
 * unchanged" — omitted keys never reach `.set()` below, but an explicit
 * `null` does, and Drizzle writes SQL NULL for those.
 */
const nullableBreedInput = z
  .union([z.string().trim().max(100), z.null()])
  .optional()
  .transform((value) => (value === undefined ? undefined : value || null))

const nullableNotesInput = z
  .union([z.string().trim().max(2000), z.null()])
  .optional()
  .transform((value) => (value === undefined ? undefined : value || null))

const nullableAgeInput = z.union([ageInput, z.null()]).optional()

const createPetSchema = z.object({
  name: z.string().trim().min(1, "Pet name is required"),
  species: z.enum(PET_SPECIES),
  breed: breedInput,
  age: ageInput.optional(),
  notes: notesInput,
})

const updatePetSchema = z
  .object({
    name: z.string().trim().min(1, "Pet name is required").optional(),
    species: z.enum(PET_SPECIES).optional(),
    breed: nullableBreedInput,
    age: nullableAgeInput,
    notes: nullableNotesInput,
  })
  .refine((data) => Object.keys(data).length > 0, { message: "No fields to update" })

export const registerPetRoutes = async (app: FastifyInstance) => {
  app.get("/pets", { preHandler: requireAuth }, async (request) => {
    const rows = await db.query.pets.findMany({
      where: eq(pets.createdBy, request.userId!),
      orderBy: pets.createdAt,
    })

    return { pets: rows }
  })

  app.get("/pets/:petId", { preHandler: [requireAuth, requirePetOwner] }, async (request) => {
    const { petId } = request.params as { petId: string }
    const pet = await db.query.pets.findFirst({ where: eq(pets.id, petId) })
    return { pet }
  })

  app.post("/pets", { preHandler: requireAuth }, async (request, reply) => {
    const body = createPetSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid request" })
    }

    const { name, species, breed, age, notes } = body.data
    const [pet] = await db
      .insert(pets)
      .values({ name, species, breed, age, notes, createdBy: request.userId! })
      .returning()

    return reply.code(201).send({ pet })
  })

  app.patch("/pets/:petId", { preHandler: [requireAuth, requirePetOwner] }, async (request, reply) => {
    const { petId } = request.params as { petId: string }
    const body = updatePetSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid request" })
    }

    const [pet] = await db
      .update(pets)
      .set({ ...body.data, updatedAt: new Date() })
      .where(eq(pets.id, petId))
      .returning()

    broadcastToPetRoom(petId, "pets")
    return { pet }
  })

  app.delete("/pets/:petId", { preHandler: [requireAuth, requirePetOwner] }, async (request) => {
    const { petId } = request.params as { petId: string }
    await db.delete(pets).where(eq(pets.id, petId))
    broadcastToPetRoom(petId, "pets")
    return { ok: true }
  })
}
