import cookie from "@fastify/cookie"
import cors from "@fastify/cors"
import Fastify from "fastify"
import { env } from "./env.js"
import { registerAuthRoutes } from "./routes/auth.js"
import { registerHealthRoutes } from "./routes/health.js"

const app = Fastify({ logger: true })

await app.register(cors, { origin: env.CORS_ORIGIN, credentials: true })
await app.register(cookie)

await app.register(registerHealthRoutes)
await app.register(registerAuthRoutes)

app
  .listen({ port: env.PORT, host: "0.0.0.0" })
  .then((address) => app.log.info(`Server listening at ${address}`))
  .catch((error) => {
    app.log.error(error)
    process.exit(1)
  })
