import type { FastifyInstance } from "fastify"
import { beforeAll, describe, expect, it, vi } from "vitest"
import { authedInject, registerUser } from "./support/client.js"

vi.mock("../src/lib/webPush.js", async () => {
  const actual = await vi.importActual<typeof import("../src/lib/webPush.js")>("../src/lib/webPush.js")
  return { ...actual, isPushConfigured: false }
})

const { buildApp } = await import("../src/app.js")

let app: FastifyInstance

beforeAll(async () => {
  app = await buildApp()
  await app.ready()
})

describe("POST /push/subscribe when push isn't configured on the server", () => {
  it("responds 503 instead of silently storing a subscription nothing will ever use", async () => {
    const { cookie } = await registerUser(app, "push-unconfigured@example.com")

    const response = await authedInject(app, cookie, {
      method: "POST",
      url: "/push/subscribe",
      payload: { endpoint: "https://push.example.com/unconfigured", keys: { p256dh: "a", auth: "b" } },
    })

    expect(response.statusCode).toBe(503)
  })
})
