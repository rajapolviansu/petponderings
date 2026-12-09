import { eq } from "drizzle-orm"
import type { FastifyInstance } from "fastify"
import { z } from "zod"
import { db } from "../db/client.js"
import { entries, pets } from "../db/schema.js"
import { requireAuth } from "../plugins/auth.js"
import { requirePetOwner } from "../plugins/petAuth.js"
import { broadcastToPetRoom } from "../realtime/rooms.js"
import { buildSignedImageUrl } from "../lib/imageSigning.js"
import { buildPetPhotoStoragePath, deleteImageFile, saveImageFile, sniffImageMimeType } from "../lib/imageStorage.js"

type PetRow = typeof pets.$inferSelect

/** Adds a short-lived signed URL for the pet's profile photo (null when it has none). */
const serializePet = (pet: PetRow) => ({
  ...pet,
  photoUrl: pet.photoPath ? buildSignedImageUrl(pet.photoPath) : null,
})

export const PET_SPECIES = ["lizard", "cat", "dog"] as const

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

    return { pets: rows.map(serializePet) }
  })

  app.get("/pets/:petId", { preHandler: [requireAuth, requirePetOwner] }, async (request) => {
    const { petId } = request.params as { petId: string }
    const pet = await db.query.pets.findFirst({ where: eq(pets.id, petId) })
    return { pet: pet ? serializePet(pet) : pet }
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

    return reply.code(201).send({ pet: serializePet(pet) })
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
    return { pet: serializePet(pet) }
  })

  app.put("/pets/:petId/photo", { preHandler: [requireAuth, requirePetOwner] }, async (request, reply) => {
    const { petId } = request.params as { petId: string }

    const file = await request.file()
    if (!file) return reply.code(400).send({ error: "No image file provided" })

    let buffer: Buffer
    try {
      buffer = await file.toBuffer()
    } catch (error) {
      if ((error as { code?: string }).code === "FST_REQ_FILE_TOO_LARGE") {
        return reply.code(413).send({ error: "Image exceeds the 50MB size limit" })
      }
      throw error
    }

    // Trust the file bytes, not the client-declared Content-Type.
    const mimeType = sniffImageMimeType(buffer)
    const relativePath = mimeType ? buildPetPhotoStoragePath(petId, mimeType) : null
    if (!relativePath) return reply.code(415).send({ error: "Unsupported image type" })

    const existing = await db.query.pets.findFirst({ where: eq(pets.id, petId) })
    await saveImageFile(relativePath, buffer)

    let pet
    try {
      ;[pet] = await db
        .update(pets)
        .set({ photoPath: relativePath, updatedAt: new Date() })
        .where(eq(pets.id, petId))
        .returning()
    } catch (error) {
      await deleteImageFile(relativePath)
      throw error
    }

    if (existing?.photoPath) {
      await deleteImageFile(existing.photoPath).catch((error) => {
        request.log.error({ err: error, path: existing.photoPath }, "Failed to delete replaced pet photo")
      })
    }

    broadcastToPetRoom(petId, "pets")
    return { pet: serializePet(pet) }
  })

  app.delete("/pets/:petId/photo", { preHandler: [requireAuth, requirePetOwner] }, async (request) => {
    const { petId } = request.params as { petId: string }
    const existing = await db.query.pets.findFirst({ where: eq(pets.id, petId) })

    const [pet] = await db
      .update(pets)
      .set({ photoPath: null, updatedAt: new Date() })
      .where(eq(pets.id, petId))
      .returning()

    if (existing?.photoPath) {
      await deleteImageFile(existing.photoPath).catch((error) => {
        request.log.error({ err: error, path: existing.photoPath }, "Failed to delete pet photo")
      })
    }

    broadcastToPetRoom(petId, "pets")
    return { pet: serializePet(pet) }
  })

  app.delete("/pets/:petId", { preHandler: [requireAuth, requirePetOwner] }, async (request) => {
    const { petId } = request.params as { petId: string }
    const existing = await db.query.pets.findFirst({ where: eq(pets.id, petId) })
    // Entries cascade away with the pet, so collect their image files first.
    const doomedEntries = await db.select({ imagePaths: entries.imagePaths }).from(entries).where(eq(entries.petId, petId))
    await db.delete(pets).where(eq(pets.id, petId))
    for (const imagePath of doomedEntries.flatMap((entry) => entry.imagePaths)) {
      await deleteImageFile(imagePath).catch((error) => {
        request.log.error({ err: error, path: imagePath }, "Failed to delete entry image of deleted pet")
      })
    }
    if (existing?.photoPath) {
      await deleteImageFile(existing.photoPath).catch((error) => {
        request.log.error({ err: error, path: existing.photoPath }, "Failed to delete pet photo")
      })
    }
    broadcastToPetRoom(petId, "pets")
    return { ok: true }
  })
}
