import { and, eq } from "drizzle-orm"
import type { FastifyInstance } from "fastify"
import { z } from "zod"
import { db } from "../db/client.js"
import { entries } from "../db/schema.js"
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_ENTRY_IMAGES,
  buildImageStoragePath,
  deleteImageFile,
  saveImageFile,
} from "../lib/imageStorage.js"
import { buildSignedImageUrl } from "../lib/imageSigning.js"
import { requireAuth } from "../plugins/auth.js"
import { requirePetEditor, requirePetMember } from "../plugins/petAuth.js"

const findEntryInPet = async (petId: string, entryId: string) =>
  db.query.entries.findFirst({ where: and(eq(entries.id, entryId), eq(entries.petId, petId)) })

const deleteImageSchema = z.object({ path: z.string().min(1) })

export const registerEntryImageRoutes = async (app: FastifyInstance) => {
  app.post(
    "/pets/:petId/entries/:entryId/images",
    { preHandler: [requireAuth, requirePetEditor] },
    async (request, reply) => {
      const { petId, entryId } = request.params as { petId: string; entryId: string }
      const entry = await findEntryInPet(petId, entryId)
      if (!entry) return reply.code(404).send({ error: "Entry not found" })

      if (entry.imagePaths.length >= MAX_ENTRY_IMAGES) {
        return reply.code(409).send({ error: `Enintään ${MAX_ENTRY_IMAGES} kuvaa per merkintä.` })
      }

      const file = await request.file()
      if (!file) return reply.code(400).send({ error: "No image file provided" })

      if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.mimetype)) {
        return reply.code(415).send({ error: "Unsupported image type" })
      }

      let buffer: Buffer
      try {
        buffer = await file.toBuffer()
      } catch (error) {
        if ((error as { code?: string }).code === "FST_REQ_FILE_TOO_LARGE") {
          return reply.code(413).send({ error: "Image exceeds the 50MB size limit" })
        }
        throw error
      }

      const relativePath = buildImageStoragePath(petId, entryId, file.mimetype)
      if (!relativePath) return reply.code(415).send({ error: "Unsupported image type" })

      await saveImageFile(relativePath, buffer)

      const [updated] = await db
        .update(entries)
        .set({ imagePaths: [...entry.imagePaths, relativePath] })
        .where(eq(entries.id, entryId))
        .returning()

      return reply.code(201).send({ entry: updated, path: relativePath, url: buildSignedImageUrl(relativePath) })
    }
  )

  app.get(
    "/pets/:petId/entries/:entryId/images/signed-url",
    { preHandler: [requireAuth, requirePetMember] },
    async (request, reply) => {
      const { petId, entryId } = request.params as { petId: string; entryId: string }
      const { path: imagePath } = request.query as { path?: string }
      if (!imagePath) return reply.code(400).send({ error: "path query parameter is required" })

      const entry = await findEntryInPet(petId, entryId)
      if (!entry) return reply.code(404).send({ error: "Entry not found" })
      if (!entry.imagePaths.includes(imagePath)) {
        return reply.code(404).send({ error: "Image not found on this entry" })
      }

      return { url: buildSignedImageUrl(imagePath) }
    }
  )

  app.delete(
    "/pets/:petId/entries/:entryId/images",
    { preHandler: [requireAuth, requirePetEditor] },
    async (request, reply) => {
      const { petId, entryId } = request.params as { petId: string; entryId: string }
      const body = deleteImageSchema.safeParse(request.body)
      if (!body.success) {
        return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid request" })
      }

      const entry = await findEntryInPet(petId, entryId)
      if (!entry) return reply.code(404).send({ error: "Entry not found" })
      if (!entry.imagePaths.includes(body.data.path)) {
        return reply.code(404).send({ error: "Image not found on this entry" })
      }

      await deleteImageFile(body.data.path)

      const [updated] = await db
        .update(entries)
        .set({ imagePaths: entry.imagePaths.filter((existingPath) => existingPath !== body.data.path) })
        .where(eq(entries.id, entryId))
        .returning()

      return { entry: updated }
    }
  )
}
