import type { FastifyInstance } from "fastify"
import { CONTENT_TYPE_BY_EXTENSION, readImageFile } from "../lib/imageStorage.js"
import { verifySignedImageRequest } from "../lib/imageSigning.js"

/**
 * Public signed-URL file server replacing Supabase Storage's
 * createSignedUrl/getPublicUrl. No session/pet-membership check here by
 * design - possession of a valid, unexpired signature is the access grant,
 * matching the semantics of a Supabase signed storage URL.
 */
export const registerStorageRoutes = async (app: FastifyInstance) => {
  app.get("/storage/image", async (request, reply) => {
    const { path: imagePath, expires, signature } = request.query as {
      path?: string
      expires?: string
      signature?: string
    }

    if (!imagePath || !expires || !signature) {
      return reply.code(400).send({ error: "path, expires and signature query parameters are required" })
    }

    if (!verifySignedImageRequest(imagePath, Number(expires), signature)) {
      return reply.code(403).send({ error: "Signature invalid or expired" })
    }

    const data = await readImageFile(imagePath)
    if (!data) return reply.code(404).send({ error: "Image not found" })

    const extension = imagePath.split(".").pop()?.toLowerCase() ?? ""
    const contentType = CONTENT_TYPE_BY_EXTENSION[extension] ?? "application/octet-stream"

    reply.header("Cache-Control", "private, max-age=3600")
    return reply.type(contentType).send(data)
  })
}
