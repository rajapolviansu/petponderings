import { randomBytes } from "node:crypto"
import { eq, inArray, isNotNull, or } from "drizzle-orm"
import type { FastifyInstance } from "fastify"
import { z } from "zod"
import { db } from "../db/client.js"
import { entries, pets, users } from "../db/schema.js"
import { env } from "../env.js"
import { isUniqueViolation } from "../lib/dbErrors.js"
import { sendPasswordResetEmail, sendWelcomeEmail } from "../lib/email.js"
import { deleteImageFile } from "../lib/imageStorage.js"
import { hashPassword, verifyPassword } from "../lib/password.js"
import { clearAuthCookie, readUserIdFromRequest, requireAuth, setAuthCookie, signAuthToken } from "../plugins/auth.js"
import { broadcastToPetRoom } from "../realtime/rooms.js"

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
})

const registerSchema = credentialsSchema.extend({ language: z.enum(["fi", "en"]).default("fi") })

const settingsSchema = z
  .object({
    nickname: z
      .string()
      .trim()
      .max(50, "Nickname must be 50 characters or fewer")
      .nullable()
      .optional()
      .transform((value) => (value === "" ? null : value)),
    language: z.enum(["fi", "en"]).optional(),
    timeFormat: z.enum(["24h", "12h"]).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: "No settings provided" })

const deleteAccountSchema = z.object({ password: z.string().min(1, "Password is required") })

const resetPasswordSchema = z.union([
  z.object({ email: z.string().trim().toLowerCase().email() }),
  z.object({ token: z.string().min(1), password: z.string().min(8) }),
])

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000 // 1 hour

const toPublicUser = (user: { id: string; email: string; nickname: string | null; language: string; timeFormat: string }) => ({
  id: user.id,
  email: user.email,
  nickname: user.nickname,
  language: user.language,
  timeFormat: user.timeFormat,
})

/** Brute-force guard for the unauthenticated credential endpoints. Disabled under test. */
const AUTH_RATE_LIMIT = {
  config: { rateLimit: { max: process.env.NODE_ENV === "test" ? 10_000 : 20, timeWindow: "1 minute" } },
}

export const registerAuthRoutes = async (app: FastifyInstance) => {
  app.post("/auth/register", AUTH_RATE_LIMIT, async (request, reply) => {
    const body = registerSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid request" })
    }

    const { email, password, language } = body.data

    const existing = await db.query.users.findFirst({ where: eq(users.email, email) })
    if (existing) {
      return reply.code(409).send({ error: "An account with this email already exists" })
    }

    const passwordHash = await hashPassword(password)

    let user: typeof users.$inferSelect
    try {
      ;[user] = await db.insert(users).values({ email, passwordHash, language }).returning()
    } catch (error) {
      // A concurrent request may have inserted the same email between the
      // check above and this insert - the unique constraint is the real
      // source of truth, so normalize that race to the same 409 response.
      if (isUniqueViolation(error)) {
        return reply.code(409).send({ error: "An account with this email already exists" })
      }
      throw error
    }

    // Skipped when no email provider is configured (dev/test, same switch as
    // password reset). A delivery failure must never fail the registration.
    if (!env.EXPOSE_PASSWORD_RESET_TOKEN) {
      try {
        await sendWelcomeEmail(user.email, language)
      } catch (error) {
        request.log.error({ err: error, userId: user.id }, "Failed to send welcome email")
      }
    }

    const token = signAuthToken(user.id)
    setAuthCookie(reply, token)

    return reply.code(201).send({ user: toPublicUser(user) })
  })

  app.post("/auth/login", AUTH_RATE_LIMIT, async (request, reply) => {
    const body = credentialsSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid request" })
    }

    const { email, password } = body.data

    const user = await db.query.users.findFirst({ where: eq(users.email, email) })
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return reply.code(401).send({ error: "Invalid email or password" })
    }

    const token = signAuthToken(user.id)
    setAuthCookie(reply, token)

    return reply.send({ user: toPublicUser(user) })
  })

  app.post("/auth/logout", async (_request, reply) => {
    clearAuthCookie(reply)
    return reply.send({ ok: true })
  })

  app.post("/auth/reset-password", AUTH_RATE_LIMIT, async (request, reply) => {
    const body = resetPasswordSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid request" })
    }

    if ("email" in body.data) {
      const user = await db.query.users.findFirst({ where: eq(users.email, body.data.email) })
      // Always return ok to avoid leaking which emails are registered.
      let resetTokenForDevResponse: string | undefined

      if (user) {
        const resetToken = randomBytes(32).toString("hex")
        const passwordResetTokenHash = await hashPassword(resetToken)
        await db
          .update(users)
          .set({ passwordResetTokenHash, passwordResetExpiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS) })
          .where(eq(users.id, user.id))

        // The token is never logged or persisted in plaintext anywhere.
        // EXPOSE_PASSWORD_RESET_TOKEN echoes it back to the caller instead of
        // emailing it, for local dev/tests where no email provider is
        // configured; it must stay off outside those environments.
        if (env.EXPOSE_PASSWORD_RESET_TOKEN) {
          resetTokenForDevResponse = resetToken
        } else {
          const resetUrl = new URL(env.CORS_ORIGIN)
          resetUrl.searchParams.set("reset_token", resetToken)
          try {
            await sendPasswordResetEmail(user.email, resetUrl.toString())
          } catch (error) {
            // Never let a provider outage/misconfiguration change this
            // endpoint's response shape - that would leak whether the email
            // is registered. Log and fall through to the generic {ok: true}.
            request.log.error({ err: error, userId: user.id }, "Failed to send password reset email")
          }
        }
      }

      return reply.send({ ok: true, ...(resetTokenForDevResponse ? { resetToken: resetTokenForDevResponse } : {}) })
    }

    const { token, password } = body.data
    const candidates = await db.query.users.findMany({ where: isNotNull(users.passwordResetTokenHash) })
    const matches = await Promise.all(
      candidates.map(async (candidate) => ({
        candidate,
        matches: await verifyPassword(token, candidate.passwordResetTokenHash!),
      }))
    )
    const user = matches.find((result) => result.matches)?.candidate

    if (!user || !user.passwordResetExpiresAt || user.passwordResetExpiresAt.getTime() < Date.now()) {
      return reply.code(400).send({ error: "Invalid or expired reset token" })
    }

    const passwordHash = await hashPassword(password)
    await db
      .update(users)
      .set({ passwordHash, passwordResetTokenHash: null, passwordResetExpiresAt: null })
      .where(eq(users.id, user.id))

    return reply.send({ ok: true })
  })

  app.get("/auth/session", async (request) => {
    const userId = readUserIdFromRequest(request)
    if (!userId) return { user: null }

    const user = await db.query.users.findFirst({ where: eq(users.id, userId) })
    return { user: user ? toPublicUser(user) : null }
  })

  app.get("/auth/me", { preHandler: requireAuth }, async (request) => {
    const user = await db.query.users.findFirst({ where: eq(users.id, request.userId!) })
    return { user: user ? toPublicUser(user) : null }
  })

  app.patch("/auth/me", { preHandler: requireAuth }, async (request, reply) => {
    const body = settingsSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid request" })
    }

    const [user] = await db.update(users).set(body.data).where(eq(users.id, request.userId!)).returning()

    return reply.send({ user: toPublicUser(user) })
  })

  /**
   * Permanently deletes the account and its data. The password is re-checked
   * so a hijacked session alone can't wipe an account. Foreign keys cascade
   * to the user's pets (and through them to entries, food guides),
   * entries they wrote and push subscriptions; stored images
   * aren't covered by the database, so they are removed explicitly.
   */
  app.delete("/auth/me", { preHandler: requireAuth }, async (request, reply) => {
    const body = deleteAccountSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid request" })
    }

    const userId = request.userId!
    const user = await db.query.users.findFirst({ where: eq(users.id, userId) })
    if (!user) {
      clearAuthCookie(reply)
      return reply.code(404).send({ error: "User not found" })
    }
    if (!(await verifyPassword(body.data.password, user.passwordHash))) {
      return reply.code(403).send({ error: "Incorrect password" })
    }

    const ownedPetIds = (await db.select({ id: pets.id }).from(pets).where(eq(pets.createdBy, userId))).map(
      (pet) => pet.id
    )
    const doomedEntries = await db
      .select({ imagePaths: entries.imagePaths })
      .from(entries)
      .where(
        ownedPetIds.length > 0
          ? or(eq(entries.userId, userId), inArray(entries.petId, ownedPetIds))
          : eq(entries.userId, userId)
      )
    const imagePaths = doomedEntries.flatMap((entry) => entry.imagePaths)

    await db.delete(users).where(eq(users.id, userId))

    for (const imagePath of imagePaths) {
      try {
        await deleteImageFile(imagePath)
      } catch (error) {
        // The account is already gone; a leftover file must not turn that into a failure.
        request.log.error({ err: error, userId }, "Failed to delete image of deleted account")
      }
    }
    for (const petId of ownedPetIds) broadcastToPetRoom(petId, "pets")

    clearAuthCookie(reply)
    return reply.send({ ok: true })
  })
}
