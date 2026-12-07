import type { FastifyInstance } from "fastify"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

// These tests exercise the branch that is skipped everywhere else in the
// suite (EXPOSE_PASSWORD_RESET_TOKEN=true globally, see vitest.config.ts):
// the real `sendPasswordResetEmail` call on a registered email, and the
// requirement that a delivery failure must not change the endpoint's
// response shape (that would leak which emails are registered).
const sendPasswordResetEmail = vi.fn()
const sendWelcomeEmail = vi.fn().mockResolvedValue(undefined)

vi.mock("../src/lib/email.js", () => ({ sendPasswordResetEmail, sendWelcomeEmail }))
vi.mock("../src/env.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/env.js")>()
  return { ...actual, env: { ...actual.env, EXPOSE_PASSWORD_RESET_TOKEN: false } }
})

const { buildApp } = await import("../src/app.js")

let app: FastifyInstance

beforeAll(async () => {
  app = await buildApp()
  await app.ready()
})

afterAll(async () => {
  await app.close()
})

const register = (email: string) => app.inject({ method: "POST", url: "/auth/register", payload: { email, password: "supersecret123" } })

describe("POST /auth/reset-password email delivery", () => {
  it("emails the reset link and never echoes the token in the response", async () => {
    sendPasswordResetEmail.mockReset().mockResolvedValue(undefined)
    await register("email-delivery@example.com")

    const response = await app.inject({
      method: "POST",
      url: "/auth/reset-password",
      payload: { email: "email-delivery@example.com" },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ ok: true })
    expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1)
    const [to, resetUrl] = sendPasswordResetEmail.mock.calls[0]
    expect(to).toBe("email-delivery@example.com")
    expect(resetUrl).toContain("reset_token=")
  })

  it("still returns the generic ok response when the email provider fails", async () => {
    sendPasswordResetEmail.mockReset().mockRejectedValue(new Error("provider outage"))
    await register("email-failure@example.com")

    const response = await app.inject({
      method: "POST",
      url: "/auth/reset-password",
      payload: { email: "email-failure@example.com" },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ ok: true })
  })
})

describe("POST /auth/register welcome email", () => {
  it("sends a welcome email to the registered address", async () => {
    sendWelcomeEmail.mockReset().mockResolvedValue(undefined)

    const response = await register("welcome@example.com")

    expect(response.statusCode).toBe(201)
    expect(sendWelcomeEmail).toHaveBeenCalledWith("welcome@example.com", "fi")
  })

  it("sends the welcome email in the language chosen at registration and stores it", async () => {
    sendWelcomeEmail.mockReset().mockResolvedValue(undefined)

    const response = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: { email: "welcome-en@example.com", password: "supersecret123", language: "en" },
    })

    expect(response.statusCode).toBe(201)
    expect(response.json().user.language).toBe("en")
    expect(sendWelcomeEmail).toHaveBeenCalledWith("welcome-en@example.com", "en")
  })

  it("still registers the user when the email provider fails", async () => {
    sendWelcomeEmail.mockReset().mockRejectedValue(new Error("provider outage"))

    const response = await register("welcome-failure@example.com")

    expect(response.statusCode).toBe(201)
  })
})
