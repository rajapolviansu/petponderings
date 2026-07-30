import { and, eq, isNotNull, isNull, sql } from "drizzle-orm"
import type { FastifyInstance } from "fastify"
import { db } from "../db/client.js"
import { petMembers, users } from "../db/schema.js"
import { requireAuth } from "../plugins/auth.js"

/**
 * Mirrors claim_pet_memberships_for_current_user: attaches pending
 * email-only invites (user_id null) to the caller's account when the invite
 * email matches, dropping the invite instead if the caller already has a
 * membership row for that pet (e.g. as its creator).
 */
export const registerPetMembershipClaimRoutes = async (app: FastifyInstance) => {
  app.post("/pet-memberships/claim", { preHandler: requireAuth }, async (request) => {
    const userId = request.userId!
    const user = await db.query.users.findFirst({ where: eq(users.id, userId) })
    if (!user) return { ok: true }

    const email = user.email.trim().toLowerCase()

    await db.transaction(async (tx) => {
      const pendingInvites = await tx.query.petMembers.findMany({
        where: and(isNull(petMembers.userId), isNotNull(petMembers.email), sql`lower(${petMembers.email}) = ${email}`),
      })

      for (const invite of pendingInvites) {
        const existingMembership = await tx.query.petMembers.findFirst({
          where: and(eq(petMembers.petId, invite.petId), eq(petMembers.userId, userId)),
        })

        if (existingMembership) {
          await tx.delete(petMembers).where(eq(petMembers.id, invite.id))
        } else {
          await tx
            .update(petMembers)
            .set({ userId, acceptedAt: invite.acceptedAt ?? new Date() })
            .where(eq(petMembers.id, invite.id))
        }
      }
    })

    return { ok: true }
  })
}
