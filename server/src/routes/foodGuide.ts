import { eq } from "drizzle-orm"
import type { FastifyInstance } from "fastify"
import { z } from "zod"
import { db } from "../db/client.js"
import { foodGuide } from "../db/schema.js"
import { requireAuth } from "../plugins/auth.js"
import { requirePetEditor, requirePetMember } from "../plugins/petAuth.js"
import { broadcastToPetRoom } from "../realtime/rooms.js"

const upsertFoodGuideSchema = z.object({
  content: z.string().default(""),
  foodLists: z.record(z.string(), z.unknown()).default({}),
})

export const registerFoodGuideRoutes = async (app: FastifyInstance) => {
  app.get("/pets/:petId/food-guide", { preHandler: [requireAuth, requirePetMember] }, async (request) => {
    const { petId } = request.params as { petId: string }
    const guide = await db.query.foodGuide.findFirst({ where: eq(foodGuide.petId, petId) })
    return { foodGuide: guide ?? null }
  })

  app.put("/pets/:petId/food-guide", { preHandler: [requireAuth, requirePetEditor] }, async (request, reply) => {
    const { petId } = request.params as { petId: string }
    const body = upsertFoodGuideSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid request" })
    }

    const [guide] = await db
      .insert(foodGuide)
      .values({ petId, userId: request.userId!, content: body.data.content, foodLists: body.data.foodLists, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: foodGuide.petId,
        set: { userId: request.userId!, content: body.data.content, foodLists: body.data.foodLists, updatedAt: new Date() },
      })
      .returning()

    broadcastToPetRoom(petId, "food_guide")
    return { foodGuide: guide }
  })
}
