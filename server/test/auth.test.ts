import type { FastifyInstance, LightMyRequestResponse } from "fastify"
import { eq } from "drizzle-orm"
import { beforeAll, describe, expect, it } from "vitest"
import { buildApp } from "../src/app.js"
import { db } from "../src/db/client.js"
import { pets, users } from "../src/db/schema.js"

let app: FastifyInstance

beforeAll(async () => {
  app = await buildApp()
  await app.ready()
})

const sessionCookie = (response: LightMyRequestResponse): string | undefined => {
  const cookie = response.cookies.find((c) => c.name === "pp_session")
  return cookie ? `pp_session=${cookie.value}` : undefined
}

const register = (email: string, password = "supersecret123") =>
  app.inject({ method: "POST", url: "/auth/register", payload: { email, password } })

const login = (email: string, password: string) =>
  app.inject({ method: "POST", url: "/auth/login", payload: { email, password } })

describe("GET /health", () => {
  it("reports ok", async () => {
    const response = await app.inject({ method: "GET", url: "/health" })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ status: "ok" })
  })
})

describe("POST /auth/register", () => {
  it("creates a user and sets a session cookie", async () => {
    const response = await register("register-success@example.com")

    expect(response.statusCode).toBe(201)
    expect(response.json().user).toMatchObject({ email: "register-success@example.com" })
    expect(sessionCookie(response)).toBeDefined()
  })

  it("rejects a weak password", async () => {
    const response = await register("register-weak@example.com", "short")
    expect(response.statusCode).toBe(400)
  })

  it("rejects a duplicate email with 409", async () => {
    await register("register-duplicate@example.com")
    const response = await register("register-duplicate@example.com")

    expect(response.statusCode).toBe(409)
  })

  it("normalizes a concurrent duplicate-email race to a single 409, never a 500", async () => {
    const email = "register-race@example.com"

    const [first, second] = await Promise.all([register(email), register(email)])

    const statusCodes = [first.statusCode, second.statusCode].sort()
    expect(statusCodes).toEqual([201, 409])

    const rows = await db.query.users.findMany({ where: eq(users.email, email) })
    expect(rows).toHaveLength(1)
  })
})

describe("POST /auth/login", () => {
  it("logs in with correct credentials", async () => {
    await register("login-success@example.com", "correcthorsebattery")
    const response = await login("login-success@example.com", "correcthorsebattery")

    expect(response.statusCode).toBe(200)
    expect(response.json().user).toMatchObject({ email: "login-success@example.com" })
    expect(sessionCookie(response)).toBeDefined()
  })

  it("rejects an unknown email", async () => {
    const response = await login("no-such-user@example.com", "correcthorsebattery")
    expect(response.statusCode).toBe(401)
  })

  it("rejects a wrong password", async () => {
    await register("login-wrongpass@example.com", "correcthorsebattery")
    const response = await login("login-wrongpass@example.com", "notthepassword")
    expect(response.statusCode).toBe(401)
  })
})

describe("GET /auth/session and GET /auth/me", () => {
  it("session reports null when not authenticated", async () => {
    const response = await app.inject({ method: "GET", url: "/auth/session" })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ user: null })
  })

  it("session reports the user once authenticated", async () => {
    const registered = await register("session-user@example.com")
    const cookie = sessionCookie(registered)!

    const response = await app.inject({ method: "GET", url: "/auth/session", cookies: { pp_session: cookie.split("=")[1] } })
    expect(response.json().user).toMatchObject({ email: "session-user@example.com" })
  })

  it("me requires authentication", async () => {
    const response = await app.inject({ method: "GET", url: "/auth/me" })
    expect(response.statusCode).toBe(401)
  })

  it("me returns the authenticated user", async () => {
    const registered = await register("me-user@example.com")
    const cookie = sessionCookie(registered)!

    const response = await app.inject({ method: "GET", url: "/auth/me", cookies: { pp_session: cookie.split("=")[1] } })
    expect(response.statusCode).toBe(200)
    expect(response.json().user).toMatchObject({ email: "me-user@example.com" })
  })

  it("new users default to no nickname, Finnish, and 24h time", async () => {
    const registered = await register("defaults-user@example.com")
    expect(registered.json().user).toMatchObject({ nickname: null, language: "fi", timeFormat: "24h" })
  })
})

describe("PATCH /auth/me", () => {
  it("requires authentication", async () => {
    const response = await app.inject({ method: "PATCH", url: "/auth/me", payload: { nickname: "Nope" } })
    expect(response.statusCode).toBe(401)
  })

  it("updates nickname, language, and time format", async () => {
    const registered = await register("settings-user@example.com")
    const cookie = sessionCookie(registered)!

    const response = await app.inject({
      method: "PATCH",
      url: "/auth/me",
      cookies: { pp_session: cookie.split("=")[1] },
      payload: { nickname: "Lizardo", language: "en", timeFormat: "12h" },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json().user).toMatchObject({ nickname: "Lizardo", language: "en", timeFormat: "12h" })
  })

  it("clears the nickname when set to an empty string", async () => {
    const registered = await register("clear-nickname-user@example.com")
    const cookie = sessionCookie(registered)!
    const cookieHeader = { pp_session: cookie.split("=")[1] }

    await app.inject({ method: "PATCH", url: "/auth/me", cookies: cookieHeader, payload: { nickname: "Temp" } })
    const response = await app.inject({ method: "PATCH", url: "/auth/me", cookies: cookieHeader, payload: { nickname: "" } })

    expect(response.statusCode).toBe(200)
    expect(response.json().user).toMatchObject({ nickname: null })
  })

  it("rejects an invalid language", async () => {
    const registered = await register("invalid-language-user@example.com")
    const cookie = sessionCookie(registered)!

    const response = await app.inject({
      method: "PATCH",
      url: "/auth/me",
      cookies: { pp_session: cookie.split("=")[1] },
      payload: { language: "de" },
    })

    expect(response.statusCode).toBe(400)
  })

  it("rejects an empty body instead of issuing a no-op update", async () => {
    const registered = await register("empty-patch-user@example.com")
    const cookie = sessionCookie(registered)!

    const response = await app.inject({
      method: "PATCH",
      url: "/auth/me",
      cookies: { pp_session: cookie.split("=")[1] },
      payload: {},
    })

    expect(response.statusCode).toBe(400)
  })
})

describe("POST /auth/logout", () => {
  it("clears the session cookie so a follow-up session check is anonymous", async () => {
    const registered = await register("logout-user@example.com")
    const cookieValue = sessionCookie(registered)!.split("=")[1]

    const logoutResponse = await app.inject({ method: "POST", url: "/auth/logout", cookies: { pp_session: cookieValue } })
    expect(logoutResponse.statusCode).toBe(200)

    const clearedCookie = logoutResponse.cookies.find((c) => c.name === "pp_session")
    expect(clearedCookie?.value).toBe("")

    const sessionResponse = await app.inject({ method: "GET", url: "/auth/session" })
    expect(sessionResponse.json()).toEqual({ user: null })
  })
})

describe("POST /auth/reset-password", () => {
  it("does not reveal whether an email is registered", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/auth/reset-password",
      payload: { email: "unknown-reset@example.com" },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ ok: true })
  })

  it("issues a reset token for a registered email and allows completing the reset", async () => {
    await register("reset-flow@example.com", "originalpassword1")

    const requestResponse = await app.inject({
      method: "POST",
      url: "/auth/reset-password",
      payload: { email: "reset-flow@example.com" },
    })
    const { resetToken } = requestResponse.json()
    expect(typeof resetToken).toBe("string")

    const confirmResponse = await app.inject({
      method: "POST",
      url: "/auth/reset-password",
      payload: { token: resetToken, password: "brandnewpassword1" },
    })
    expect(confirmResponse.statusCode).toBe(200)

    const oldPasswordLogin = await login("reset-flow@example.com", "originalpassword1")
    expect(oldPasswordLogin.statusCode).toBe(401)

    const newPasswordLogin = await login("reset-flow@example.com", "brandnewpassword1")
    expect(newPasswordLogin.statusCode).toBe(200)
  })

  it("rejects reusing an already-consumed reset token", async () => {
    await register("reset-reuse@example.com", "originalpassword1")
    const requestResponse = await app.inject({
      method: "POST",
      url: "/auth/reset-password",
      payload: { email: "reset-reuse@example.com" },
    })
    const { resetToken } = requestResponse.json()

    await app.inject({ method: "POST", url: "/auth/reset-password", payload: { token: resetToken, password: "firstnewpass1" } })
    const secondAttempt = await app.inject({
      method: "POST",
      url: "/auth/reset-password",
      payload: { token: resetToken, password: "secondnewpass1" },
    })

    expect(secondAttempt.statusCode).toBe(400)
  })

  it("rejects an invalid token", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/auth/reset-password",
      payload: { token: "not-a-real-token", password: "somenewpassword1" },
    })
    expect(response.statusCode).toBe(400)
  })

  it("rejects an expired token", async () => {
    await register("reset-expired@example.com", "originalpassword1")
    const requestResponse = await app.inject({
      method: "POST",
      url: "/auth/reset-password",
      payload: { email: "reset-expired@example.com" },
    })
    const { resetToken } = requestResponse.json()

    await db
      .update(users)
      .set({ passwordResetExpiresAt: new Date(Date.now() - 1000) })
      .where(eq(users.email, "reset-expired@example.com"))

    const confirmResponse = await app.inject({
      method: "POST",
      url: "/auth/reset-password",
      payload: { token: resetToken, password: "somenewpassword1" },
    })
    expect(confirmResponse.statusCode).toBe(400)
  })
})

describe("DELETE /auth/me", () => {
  const deleteAccount = (cookie: string | undefined, payload: unknown) =>
    app.inject({ method: "DELETE", url: "/auth/me", cookies: cookie ? { pp_session: cookie.split("=")[1] } : {}, payload })

  it("requires authentication", async () => {
    const response = await deleteAccount(undefined, { password: "supersecret123" })
    expect(response.statusCode).toBe(401)
  })

  it("rejects a wrong password and keeps the account", async () => {
    const email = "delete-wrong-password@example.com"
    const cookie = sessionCookie(await register(email))

    const response = await deleteAccount(cookie, { password: "not-the-password" })

    expect(response.statusCode).toBe(403)
    expect(await db.query.users.findFirst({ where: eq(users.email, email) })).toBeDefined()
  })

  it("requires a password in the body", async () => {
    const cookie = sessionCookie(await register("delete-no-password@example.com"))
    const response = await deleteAccount(cookie, {})
    expect(response.statusCode).toBe(400)
  })

  it("deletes the user and their pets, and prevents further login", async () => {
    const email = "delete-success@example.com"
    const registered = await register(email)
    const cookie = sessionCookie(registered)
    const userId = registered.json().user.id as string
    await db.insert(pets).values({ name: "Doomed", createdBy: userId })

    const response = await deleteAccount(cookie, { password: "supersecret123" })

    expect(response.statusCode).toBe(200)
    expect(await db.query.users.findFirst({ where: eq(users.email, email) })).toBeUndefined()
    expect(await db.query.pets.findFirst({ where: eq(pets.createdBy, userId) })).toBeUndefined()
    expect((await login(email, "supersecret123")).statusCode).toBe(401)
  })
})

describe("GET /auth/me/export", () => {
  it("requires authentication", async () => {
    const response = await app.inject({ method: "GET", url: "/auth/me/export" })
    expect(response.statusCode).toBe(401)
  })

  it("returns the account, its pets and entries as a downloadable JSON file", async () => {
    const registered = await register("export-success@example.com")
    const cookie = sessionCookie(registered)!.split("=")[1]
    const created = await app.inject({
      method: "POST",
      url: "/pets",
      cookies: { pp_session: cookie },
      payload: { name: "Aamos", species: "lizard" },
    })
    const petId = created.json().pet.id as string
    await app.inject({
      method: "POST",
      url: `/pets/${petId}/entries`,
      cookies: { pp_session: cookie },
      payload: { date: "2026-01-01", notes: "Söi hyvin" },
    })

    const response = await app.inject({ method: "GET", url: "/auth/me/export", cookies: { pp_session: cookie } })

    expect(response.statusCode).toBe(200)
    expect(response.headers["content-disposition"]).toContain("attachment")
    const body = response.json()
    expect(body.account).toMatchObject({ email: "export-success@example.com" })
    expect(body.account).not.toHaveProperty("passwordHash")
    expect(body.pets).toHaveLength(1)
    expect(body.pets[0]).toMatchObject({ name: "Aamos", yourRole: "owner" })
    expect(body.pets[0].entries[0]).toMatchObject({ notes: "Söi hyvin", writtenByYou: true })
    expect(body.pets[0].entries[0]).not.toHaveProperty("userId")
  })

  it("does not include pets the user is not a member of", async () => {
    const owner = sessionCookie(await register("export-owner@example.com"))!.split("=")[1]
    await app.inject({ method: "POST", url: "/pets", cookies: { pp_session: owner }, payload: { name: "Secret", species: "cat" } })
    const stranger = sessionCookie(await register("export-stranger@example.com"))!.split("=")[1]

    const response = await app.inject({ method: "GET", url: "/auth/me/export", cookies: { pp_session: stranger } })

    expect(response.json().pets).toEqual([])
  })
})
