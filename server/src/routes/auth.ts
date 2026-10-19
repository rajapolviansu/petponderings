import { randomBytes } from "node:crypto"
import { and, eq, inArray, isNotNull, or } from "drizzle-orm"
import type { FastifyInstance } from "fastify"
import { z } from "zod"
import { db } from "../db/client.js"
import { entries, foodGuide, petMembers, pets, pushSubscriptions, users } from "../db/schema.js"
import { env } from "../env.js"
import { isUniqueViolation } from "../lib/dbErrors.js"
import { sendPasswordResetEmail } from "../lib/email.js"
import { buildSignedImageUrl } from "../lib/imageSigning.js"
import { deleteImageFile } from "../lib/imageStorage.js"
import { hashPassword, verifyPassword } from "../lib/password.js"
import { clearAuthCookie, readUserIdFromRequest, requireAuth, setAuthCookie, signAuthToken } from "../plugins/auth.js"
import { broadcastToPetRoom } from "../realtime/rooms.js"

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
})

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

export const registerAuthRoutes = async (app: FastifyInstance) => {
  app.post("/auth/register", async (request, reply) => {
    const body = credentialsSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid request" })
    }

    const { email, password } = body.data

    const existing = await db.query.users.findFirst({ where: eq(users.email, email) })
    if (existing) {
      return reply.code(409).send({ error: "An account with this email already exists" })
    }

    const passwordHash = await hashPassword(password)

    let user: typeof users.$inferSelect
    try {
      ;[user] = await db.insert(users).values({ email, passwordHash }).returning()
    } catch (error) {
      // A concurrent request may have inserted the same email between the
      // check above and this insert - the unique constraint is the real
      // source of truth, so normalize that race to the same 409 response.
      if (isUniqueViolation(error)) {
        return reply.code(409).send({ error: "An account with this email already exists" })
      }
      throw error
    }

    const token = signAuthToken(user.id)
    setAuthCookie(reply, token)

    return reply.code(201).send({ user: toPublicUser(user) })
  })

  app.post("/auth/login", async (request, reply) => {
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

  app.post("/auth/reset-password", async (request, reply) => {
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

  /**
   * GDPR data portability: everything the account holds, as one JSON document.
   * Covers the pets the user is an accepted member of (with their entries and
   * food guides), their push subscriptions and settings. Other people's data is
   * left out - co-members' emails, and the author ids of entries written by
   * someone else - and push subscription keys are secrets, so only the
   * endpoint is included. Image links are signed and short-lived, like those
   * the app itself uses.
   */
  app.get("/auth/me/export", { preHandler: requireAuth }, async (request, reply) => {
    const userId = request.userId!
    const user = await db.query.users.findFirst({ where: eq(users.id, userId) })
    if (!user) {
      clearAuthCookie(reply)
      return reply.code(404).send({ error: "User not found" })
    }

    const memberships = await db.query.petMembers.findMany({
      where: and(eq(petMembers.userId, userId), isNotNull(petMembers.acceptedAt)),
    })
    const petIds = memberships.map((membership) => membership.petId)

    const [petRows, entryRows, foodGuideRows, subscriptionRows] = await Promise.all([
      petIds.length > 0 ? db.select().from(pets).where(inArray(pets.id, petIds)) : [],
      petIds.length > 0 ? db.select().from(entries).where(inArray(entries.petId, petIds)) : [],
      petIds.length > 0 ? db.select().from(foodGuide).where(inArray(foodGuide.petId, petIds)) : [],
      db.select({ endpoint: pushSubscriptions.endpoint, createdAt: pushSubscriptions.createdAt })
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.userId, userId)),
    ])

    const roleByPetId = new Map(memberships.map((membership) => [membership.petId, membership.role]))

    const exportPets = petRows.map((pet) => ({
      id: pet.id,
      name: pet.name,
      species: pet.species,
      breed: pet.breed,
      age: pet.age,
      notes: pet.notes,
      createdAt: pet.createdAt,
      updatedAt: pet.updatedAt,
      yourRole: roleByPetId.get(pet.id),
      entries: entryRows
        .filter((entry) => entry.petId === pet.id)
        .map(({ userId: authorId, petId: _petId, imagePaths, ...entry }) => ({
          ...entry,
          writtenByYou: authorId === userId,
          images: imagePaths.map((path) => ({ path, url: buildSignedImageUrl(path) })),
        })),
      foodGuide: (() => {
        const guide = foodGuideRows.find((row) => row.petId === pet.id)
        return guide ? { content: guide.content, foodLists: guide.foodLists, updatedAt: guide.updatedAt } : null
      })(),
    }))

    return reply
      .header("Content-Disposition", 'attachment; filename="pet-ponderings-export.json"')
      .send({
        exportedAt: new Date().toISOString(),
        account: {
          id: user.id,
          email: user.email,
          nickname: user.nickname,
          language: user.language,
          timeFormat: user.timeFormat,
          createdAt: user.createdAt,
        },
        pets: exportPets,
        pushSubscriptions: subscriptionRows,
        note: "Image links in this file expire after one hour.",
      })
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
   * to the user's pets (and through them to entries, members, food guides),
   * entries they wrote, push subscriptions and memberships; stored images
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
