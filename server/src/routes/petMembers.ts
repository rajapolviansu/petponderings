import { and, eq } from "drizzle-orm"
import type { FastifyInstance } from "fastify"
import { z } from "zod"
import { db } from "../db/client.js"
import { petMembers } from "../db/schema.js"
import { requireAuth } from "../plugins/auth.js"
import { isUniqueViolation } from "../lib/dbErrors.js"
import { petHasAcceptedOwnerAfterMemberChange } from "../lib/petAccess.js"
import { requirePetMember, requirePetOwner } from "../plugins/petAuth.js"

const PET_MEMBER_ROLES = ["owner", "editor", "viewer"] as const

const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(PET_MEMBER_ROLES).default("viewer"),
})

const updateMemberSchema = z.object({
  role: z.enum(PET_MEMBER_ROLES),
})

const findMemberInPet = async (petId: string, memberId: string) =>
  db.query.petMembers.findFirst({ where: and(eq(petMembers.id, memberId), eq(petMembers.petId, petId)) })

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

    const member = await findMemberInPet(petId, memberId)
    if (!member) return reply.code(404).send({ error: "Member not found" })

    const staysValid = await petHasAcceptedOwnerAfterMemberChange(db, petId, memberId, body.data.role, member.acceptedAt)
    if (!staysValid) {
      return reply.code(409).send({ error: "A pet must always keep at least one accepted owner" })
    }

    const [updated] = await db.update(petMembers).set({ role: body.data.role }).where(eq(petMembers.id, memberId)).returning()
    return { member: updated }
  })

  app.delete("/pets/:petId/members/:memberId", { preHandler: [requireAuth, requirePetOwner] }, async (request, reply) => {
    const { petId, memberId } = request.params as { petId: string; memberId: string }

    const member = await findMemberInPet(petId, memberId)
    if (!member) return reply.code(404).send({ error: "Member not found" })

    const staysValid = await petHasAcceptedOwnerAfterMemberChange(db, petId, memberId, null, null)
    if (!staysValid) {
      return reply.code(409).send({ error: "A pet must always keep at least one accepted owner" })
    }

    await db.delete(petMembers).where(eq(petMembers.id, memberId))
    return { ok: true }
  })
}
