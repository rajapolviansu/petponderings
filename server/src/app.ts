import cookie from "@fastify/cookie"
import cors from "@fastify/cors"
import multipart from "@fastify/multipart"
import websocket from "@fastify/websocket"
import Fastify from "fastify"
import { env } from "./env.js"
import { MAX_IMAGE_UPLOAD_BYTES } from "./lib/imageStorage.js"
import { registerRealtimeRoutes } from "./realtime/websocket.js"
import { registerAuthRoutes } from "./routes/auth.js"
import { registerEntryImageRoutes } from "./routes/entryImages.js"
import { registerEntryRoutes } from "./routes/entries.js"
import { registerFoodGuideRoutes } from "./routes/foodGuide.js"
import { registerHealthRoutes } from "./routes/health.js"
import { registerPetMemberRoutes } from "./routes/petMembers.js"
import { registerPetMembershipClaimRoutes } from "./routes/petMemberships.js"
import { registerPetRoutes } from "./routes/pets.js"
import { registerPushRoutes } from "./routes/push.js"
import { registerStorageRoutes } from "./routes/storage.js"

export const buildApp = async () => {
  const app = Fastify({ logger: process.env.NODE_ENV !== "test" })

  await app.register(cors, { origin: env.CORS_ORIGIN, credentials: true })
  await app.register(cookie)
  await app.register(multipart, { limits: { fileSize: MAX_IMAGE_UPLOAD_BYTES, files: 1 } })
  await app.register(websocket)

  await app.register(registerRealtimeRoutes)
  await app.register(registerHealthRoutes)
  await app.register(registerAuthRoutes)
  await app.register(registerPetRoutes)
  await app.register(registerPetMembershipClaimRoutes)
  await app.register(registerPetMemberRoutes)
  await app.register(registerEntryRoutes)
  await app.register(registerEntryImageRoutes)
  await app.register(registerFoodGuideRoutes)
  await app.register(registerStorageRoutes)
  await app.register(registerPushRoutes)

  return app
}
