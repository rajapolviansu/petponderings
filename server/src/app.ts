import cookie from "@fastify/cookie"
import cors from "@fastify/cors"
import Fastify from "fastify"
import { env } from "./env.js"
import { registerAuthRoutes } from "./routes/auth.js"
import { registerEntryRoutes } from "./routes/entries.js"
import { registerFoodGuideRoutes } from "./routes/foodGuide.js"
import { registerHealthRoutes } from "./routes/health.js"
import { registerPetMemberRoutes } from "./routes/petMembers.js"
import { registerPetMembershipClaimRoutes } from "./routes/petMemberships.js"
import { registerPetRoutes } from "./routes/pets.js"

export const buildApp = async () => {
  const app = Fastify({ logger: process.env.NODE_ENV !== "test" })

  await app.register(cors, { origin: env.CORS_ORIGIN, credentials: true })
  await app.register(cookie)

  await app.register(registerHealthRoutes)
  await app.register(registerAuthRoutes)
  await app.register(registerPetRoutes)
  await app.register(registerPetMembershipClaimRoutes)
  await app.register(registerPetMemberRoutes)
  await app.register(registerEntryRoutes)
  await app.register(registerFoodGuideRoutes)

  return app
}
