import { and, eq } from "drizzle-orm"
import type { FastifyInstance } from "fastify"
import { z } from "zod"
import { db } from "../db/client.js"
import { petMembers } from "../db/schema.js"
import { requireAuth } from "../plugins/auth.js"
import { isUniqueViolation } from "../lib/dbErrors.js"
import { petHasAcceptedOwnerAfterMemberChange } from "../lib/petAccess.js"
import { requirePetMember, requirePetOwner } from "../plugins/petAuth.js"
import { broadcastToPetRoom } from "../realtime/rooms.js"

const PET_MEMBER_ROLES = ["owner", "editor", "viewer"] as const

const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(PET_MEMBER_ROLES).default("viewer"),
})

const updateMemberSchema = z.object({
  role: z.enum(PET_MEMBER_ROLES),
})

type DbOrTx = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0]

const findMemberInPet = async (executor: DbOrTx, petId: string, memberId: string) =>
  executor.query.petMembers.findFirst({ where: and(eq(petMembers.id, memberId), eq(petMembers.petId, petId)) })

class NotFoundError extends Error {}
class OwnerInvariantError extends Error {}

/**
 * Locks every pet_members row for this pet for the lifetime of the
 * transaction, so a concurrent demote/delete on the same pet blocks until
 * this one commits - otherwise two requests could each read "another
 * accepted owner exists" before either mutation lands, and both pass the
 * invariant check while leaving zero accepted owners.
 */
const lockPetMemberRows = async (tx: DbOrTx, petId: string) => {
  await tx.select({ id: petMembers.id }).from(petMembers).where(eq(petMembers.petId, petId)).for("update")
}

export const registerPetMemberRoutes = async (app: FastifyInstance) => {
  app.get("/pets/:petId/members", { preHandler: [requireAuth, requirePetMember] }, async (request) => {
    const { petId } = request.params as { petId: string }
    const members = await db.query.petMembers.findMany({ where: eq(petMembers.petId, petId) })
    return { members }
  })

  app.post("/pets/:petId/members", { preHandler: [requireAuth, requirePetOwner] }, async (request, reply) => {
    const { petId } = request.params as { petId: string }
    const body = inviteMemberSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid request" })
    }

    try {
      const [member] = await db
        .insert(petMembers)
        .values({ petId, email: body.data.email, role: body.data.role })
        .returning()
      broadcastToPetRoom(petId, "pet_members")
      return reply.code(201).send({ member })
    } catch (error) {
      if (isUniqueViolation(error)) {
        return reply.code(409).send({ error: "This person is already a member of this pet" })
      }
      throw error
    }
  })

  app.patch("/pets/:petId/members/:memberId", { preHandler: [requireAuth, requirePetOwner] }, async (request, reply) => {
    const { petId, memberId } = request.params as { petId: string; memberId: string }
    const body = updateMemberSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: body.error.issues[0]?.message ?? "Invalid request" })
    }

    try {
      const updated = await db.transaction(async (tx) => {
        await lockPetMemberRows(tx, petId)

        const member = await findMemberInPet(tx, petId, memberId)
        if (!member) throw new NotFoundError()

        const staysValid = await petHasAcceptedOwnerAfterMemberChange(tx, petId, memberId, body.data.role, member.acceptedAt)
        if (!staysValid) throw new OwnerInvariantError()

        const [updatedMember] = await tx
          .update(petMembers)
          .set({ role: body.data.role })
          .where(eq(petMembers.id, memberId))
          .returning()
        return updatedMember
      })

      broadcastToPetRoom(petId, "pet_members")
      return { member: updated }
    } catch (error) {
      if (error instanceof NotFoundError) return reply.code(404).send({ error: "Member not found" })
      if (error instanceof OwnerInvariantError) {
        return reply.code(409).send({ error: "A pet must always keep at least one accepted owner" })
      }
      throw error
    }
  })

  app.delete("/pets/:petId/members/:memberId", { preHandler: [requireAuth, requirePetOwner] }, async (request, reply) => {
    const { petId, memberId } = request.params as { petId: string; memberId: string }

    try {
      await db.transaction(async (tx) => {
        await lockPetMemberRows(tx, petId)

        const member = await findMemberInPet(tx, petId, memberId)
        if (!member) throw new NotFoundError()

        const staysValid = await petHasAcceptedOwnerAfterMemberChange(tx, petId, memberId, null, null)
        if (!staysValid) throw new OwnerInvariantError()

        await tx.delete(petMembers).where(eq(petMembers.id, memberId))
      })

      broadcastToPetRoom(petId, "pet_members")
      return { ok: true }
    } catch (error) {
      if (error instanceof NotFoundError) return reply.code(404).send({ error: "Member not found" })
      if (error instanceof OwnerInvariantError) {
        return reply.code(409).send({ error: "A pet must always keep at least one accepted owner" })
      }
      throw error
    }
  })
}
