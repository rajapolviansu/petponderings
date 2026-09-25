import { eq } from "drizzle-orm"
import type { FastifyInstance } from "fastify"
import { beforeAll, describe, expect, it } from "vitest"
import { buildApp } from "../src/app.js"
import { db } from "../src/db/client.js"
import { pushSubscriptions } from "../src/db/schema.js"
import { authedInject, registerUser } from "./support/client.js"

let app: FastifyInstance

beforeAll(async () => {
  app = await buildApp()
  await app.ready()
})

const subscription = (endpoint: string) => ({
  endpoint,
  keys: { p256dh: "p256dh-key", auth: "auth-key" },
})

describe("GET /push/public-key", () => {
  it("returns the configured VAPID public key", async () => {
    const response = await app.inject({ method: "GET", url: "/push/public-key" })
    expect(response.statusCode).toBe(200)
    expect(typeof response.json().publicKey).toBe("string")
  })
})

describe("POST /push/subscribe", () => {
  it("requires authentication", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/push/subscribe",
      payload: subscription("https://push.example.com/a"),
    })
    expect(response.statusCode).toBe(401)
  })

  it("rejects a payload missing subscription keys", async () => {
    const { cookie } = await registerUser(app, "push-invalid@example.com")
    const response = await authedInject(app, cookie, {
      method: "POST",
      url: "/push/subscribe",
      payload: { endpoint: "https://push.example.com/b" },
    })
    expect(response.statusCode).toBe(400)
  })

  it("stores a subscription for the authenticated user", async () => {
    const { cookie, userId } = await registerUser(app, "push-subscribe@example.com")
    const endpoint = "https://push.example.com/c"

    const response = await authedInject(app, cookie, {
      method: "POST",
      url: "/push/subscribe",
      payload: subscription(endpoint),
    })
    expect(response.statusCode).toBe(201)

    const rows = await db.query.pushSubscriptions.findMany({ where: eq(pushSubscriptions.endpoint, endpoint) })
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ userId, endpoint, p256dh: "p256dh-key", auth: "auth-key" })
  })

  it("re-subscribing the same endpoint as a different user reassigns it instead of erroring", async () => {
    const endpoint = "https://push.example.com/d"
    const { cookie: firstCookie } = await registerUser(app, "push-first@example.com")
    await authedInject(app, firstCookie, { method: "POST", url: "/push/subscribe", payload: subscription(endpoint) })

    const { cookie: secondCookie, userId: secondUserId } = await registerUser(app, "push-second@example.com")
    const response = await authedInject(app, secondCookie, {
      method: "POST",
      url: "/push/subscribe",
      payload: subscription(endpoint),
    })
    expect(response.statusCode).toBe(201)

    const rows = await db.query.pushSubscriptions.findMany({ where: eq(pushSubscriptions.endpoint, endpoint) })
    expect(rows).toHaveLength(1)
    expect(rows[0].userId).toBe(secondUserId)
  })
})

describe("DELETE /push/subscribe", () => {
  it("removes the caller's own subscription", async () => {
    const { cookie } = await registerUser(app, "push-unsubscribe@example.com")
    const endpoint = "https://push.example.com/e"
    await authedInject(app, cookie, { method: "POST", url: "/push/subscribe", payload: subscription(endpoint) })

    const response = await authedInject(app, cookie, {
      method: "DELETE",
      url: "/push/subscribe",
      payload: { endpoint },
    })
    expect(response.statusCode).toBe(200)

    const rows = await db.query.pushSubscriptions.findMany({ where: eq(pushSubscriptions.endpoint, endpoint) })
    expect(rows).toHaveLength(0)
  })

  it("does not remove another user's subscription", async () => {
    const { cookie: owner } = await registerUser(app, "push-owner@example.com")
    const endpoint = "https://push.example.com/f"
    await authedInject(app, owner, { method: "POST", url: "/push/subscribe", payload: subscription(endpoint) })

    const { cookie: stranger } = await registerUser(app, "push-stranger@example.com")
    const response = await authedInject(app, stranger, {
      method: "DELETE",
      url: "/push/subscribe",
      payload: { endpoint },
    })
    expect(response.statusCode).toBe(200)

    const rows = await db.query.pushSubscriptions.findMany({ where: eq(pushSubscriptions.endpoint, endpoint) })
    expect(rows).toHaveLength(1)
  })
})
