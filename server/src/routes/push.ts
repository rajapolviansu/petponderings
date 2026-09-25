import { and, eq } from "drizzle-orm"
import type { FastifyInstance } from "fastify"
import { z } from "zod"
import { db } from "../db/client.js"
import { pushSubscriptions } from "../db/schema.js"
import { env } from "../env.js"
import { isPushConfigured } from "../lib/webPush.js"
import { requireAuth } from "../plugins/auth.js"

const subscriptionSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
})

export const registerPushRoutes = async (app: FastifyInstance) => {
  app.get("/push/public-key", async () => ({ publicKey: env.VAPID_PUBLIC_KEY || null }))

  app.post("/push/subscribe", { preHandler: requireAuth }, async (request, reply) => {
    if (!isPushConfigured) {
      return reply.code(503).send({ error: "Push notifications are not configured on this server" })
    }

    const body = subscriptionSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid request" })
    }

    const { endpoint, keys } = body.data
    await db
      .insert(pushSubscriptions)
      .values({ userId: request.userId!, endpoint, p256dh: keys.p256dh, auth: keys.auth })
      .onConflictDoUpdate({
        target: pushSubscriptions.endpoint,
        set: { userId: request.userId!, p256dh: keys.p256dh, auth: keys.auth },
      })

    return reply.code(201).send({ ok: true })
  })

  app.delete("/push/subscribe", { preHandler: requireAuth }, async (request, reply) => {
    const body = z.object({ endpoint: z.string().url() }).safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid request" })
    }

    await db
      .delete(pushSubscriptions)
      .where(and(eq(pushSubscriptions.endpoint, body.data.endpoint), eq(pushSubscriptions.userId, request.userId!)))

    return { ok: true }
  })
}
