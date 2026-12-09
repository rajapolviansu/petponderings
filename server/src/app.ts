import cookie from "@fastify/cookie"
import cors from "@fastify/cors"
import helmet from "@fastify/helmet"
import multipart from "@fastify/multipart"
import rateLimit from "@fastify/rate-limit"
import websocket from "@fastify/websocket"
import Fastify from "fastify"
import { env } from "./env.js"
import { serializeRequest } from "./lib/logging.js"
import { MAX_IMAGE_UPLOAD_BYTES } from "./lib/imageStorage.js"
import { registerRealtimeRoutes } from "./realtime/websocket.js"
import { registerAuthRoutes } from "./routes/auth.js"
import { registerEntryImageRoutes } from "./routes/entryImages.js"
import { registerEntryRoutes } from "./routes/entries.js"
import { registerFoodGuideRoutes } from "./routes/foodGuide.js"
import { registerHealthRoutes } from "./routes/health.js"
import { registerPetRoutes } from "./routes/pets.js"
import { registerPushRoutes } from "./routes/push.js"
import { registerStorageRoutes } from "./routes/storage.js"

export const buildApp = async () => {
  const app = Fastify({
    logger: process.env.NODE_ENV !== "test" ? { serializers: { req: serializeRequest } } : false,
    // The API runs behind nginx; without this every client would share the proxy's IP
    // and therefore one rate-limit bucket.
    trustProxy: true,
  })

  await app.register(cors, { origin: env.CORS_ORIGIN, credentials: true })
  // Images are fetched cross-origin in dev (frontend and API on different ports).
  await app.register(helmet, { crossOriginResourcePolicy: { policy: "cross-origin" } })
  // Opt-in per route (see AUTH_RATE_LIMIT) so normal API use is never throttled.
  await app.register(rateLimit, { global: false })
  await app.register(cookie)
  await app.register(multipart, { limits: { fileSize: MAX_IMAGE_UPLOAD_BYTES, files: 1 } })
  await app.register(websocket)

  await app.register(registerRealtimeRoutes)
  await app.register(registerHealthRoutes)
  await app.register(registerAuthRoutes)
  await app.register(registerPetRoutes)
  await app.register(registerEntryRoutes)
  await app.register(registerEntryImageRoutes)
  await app.register(registerFoodGuideRoutes)
  await app.register(registerStorageRoutes)
  await app.register(registerPushRoutes)

  return app
}
