import { and, desc, eq } from "drizzle-orm"
import type { FastifyInstance } from "fastify"
import { z } from "zod"
import { db } from "../db/client.js"
import { entries } from "../db/schema.js"
import { isUniqueViolation } from "../lib/dbErrors.js"
import { MAX_ENTRY_IMAGES } from "../lib/imageStorage.js"
import { requireAuth } from "../plugins/auth.js"
import { requirePetOwner } from "../plugins/petAuth.js"
import { broadcastToPetRoom } from "../realtime/rooms.js"

const numericInput = z
  .union([z.string(), z.number()])
  .refine((value) => Number.isFinite(typeof value === "number" ? value : Number(value)), {
    message: "Must be a valid number",
  })
  .transform((value) => String(value))

const dateInput = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format")
  .refine((value) => !Number.isNaN(new Date(value).getTime()), { message: "Invalid date" })

const entryFieldsSchema = z.object({
  date: dateInput,
  food: z.string().trim().optional(),
  weight: numericInput.optional(),
  length: numericInput.optional(),
  mood: z.string().trim().optional(),
  notes: z.string().optional(),
  hasPooped: z.boolean().optional(),
  isShedding: z.boolean().optional(),
  calciumGiven: z.boolean().optional(),
  isBrumating: z.boolean().optional(),
  water: numericInput.optional(),
  vitaminGiven: z.boolean().optional(),
  calciumD3Given: z.boolean().optional(),
  medicationGiven: z.boolean().optional(),
  medicationName: z.string().trim().optional(),
  medicationDosage: z.string().trim().optional(),
  careFlags: z.record(z.string(), z.boolean()).optional(),
  imagePaths: z.array(z.string()).max(MAX_ENTRY_IMAGES).optional(),
})

/**
 * The client generates the entry id so that an edit or delete queued while
 * offline still targets the same row once the queue is replayed to the server.
 */
const createEntrySchema = entryFieldsSchema.extend({ id: z.string().uuid().optional() })
const updateEntrySchema = entryFieldsSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, { message: "No fields to update" })

/**
 * Image paths are issued by the upload route as `<petId>/<entryId>/<uuid>.<ext>`.
 * Rejecting anything else stops a client from attaching another pet's files
 * (and then requesting signed URLs for them) via the entry payload.
 */
const imagePathsBelongToPet = (petId: string, paths: string[] | undefined, entryId?: string) =>
  (paths ?? []).every((imagePath) => {
    const [pet, entry, file, ...rest] = imagePath.split("/")
    return pet === petId && Boolean(file) && rest.length === 0 && (!entryId || entry === entryId)
  })

const findEntryInPet = async (petId: string, entryId: string) =>
  db.query.entries.findFirst({ where: and(eq(entries.id, entryId), eq(entries.petId, petId)) })

export const registerEntryRoutes = async (app: FastifyInstance) => {
  app.get("/pets/:petId/entries", { preHandler: [requireAuth, requirePetOwner] }, async (request) => {
    const { petId } = request.params as { petId: string }
    const rows = await db.query.entries.findMany({ where: eq(entries.petId, petId), orderBy: desc(entries.date) })
    return { entries: rows }
  })

  app.get("/pets/:petId/entries/:entryId", { preHandler: [requireAuth, requirePetOwner] }, async (request, reply) => {
    const { petId, entryId } = request.params as { petId: string; entryId: string }
    const entry = await findEntryInPet(petId, entryId)
    if (!entry) return reply.code(404).send({ error: "Entry not found" })
    return { entry }
  })

  app.post("/pets/:petId/entries", { preHandler: [requireAuth, requirePetOwner] }, async (request, reply) => {
    const { petId } = request.params as { petId: string }
    const body = createEntrySchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid request" })
    }

    if (!imagePathsBelongToPet(petId, body.data.imagePaths, body.data.id)) {
      return reply.code(400).send({ error: "Invalid image path" })
    }

    let entry
    try {
      ;[entry] = await db
        .insert(entries)
        .values({ ...body.data, petId, userId: request.userId! })
        .returning()
    } catch (error) {
      // The client-supplied id is already taken - typically an offline-queue
      // retry whose first attempt committed before the connection dropped.
      if (isUniqueViolation(error)) return reply.code(409).send({ error: "Entry already exists" })
      throw error
    }

    broadcastToPetRoom(petId, "entries")
    return reply.code(201).send({ entry })
  })

  app.patch("/pets/:petId/entries/:entryId", { preHandler: [requireAuth, requirePetOwner] }, async (request, reply) => {
    const { petId, entryId } = request.params as { petId: string; entryId: string }
    const body = updateEntrySchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid request" })
    }

    if (!imagePathsBelongToPet(petId, body.data.imagePaths, entryId)) {
      return reply.code(400).send({ error: "Invalid image path" })
    }

    const existing = await findEntryInPet(petId, entryId)
    if (!existing) return reply.code(404).send({ error: "Entry not found" })

    const [entry] = await db.update(entries).set(body.data).where(eq(entries.id, entryId)).returning()
    broadcastToPetRoom(petId, "entries")
    return { entry }
  })

  app.delete("/pets/:petId/entries/:entryId", { preHandler: [requireAuth, requirePetOwner] }, async (request, reply) => {
    const { petId, entryId } = request.params as { petId: string; entryId: string }
    const existing = await findEntryInPet(petId, entryId)
    if (!existing) return reply.code(404).send({ error: "Entry not found" })

    await db.delete(entries).where(eq(entries.id, entryId))
    broadcastToPetRoom(petId, "entries")
    return { ok: true }
  })
}
