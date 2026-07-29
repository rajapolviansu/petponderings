import cookie from "@fastify/cookie"
import cors from "@fastify/cors"
import Fastify from "fastify"
import { env } from "./env.js"
import { registerAuthRoutes } from "./routes/auth.js"
import { registerHealthRoutes } from "./routes/health.js"

export const buildApp = async () => {
  const app = Fastify({ logger: process.env.NODE_ENV !== "test" })

  await app.register(cors, { origin: env.CORS_ORIGIN, credentials: true })
  await app.register(cookie)

  await app.register(registerHealthRoutes)
  await app.register(registerAuthRoutes)

  return app
}
