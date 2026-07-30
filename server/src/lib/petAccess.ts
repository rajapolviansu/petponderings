import { and, eq, isNotNull, ne } from "drizzle-orm"
import { db } from "../db/client.js"
import { pets, petMembers } from "../db/schema.js"

type DbOrTx = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0]

const findAcceptedMembership = async (executor: DbOrTx, userId: string, petId: string) =>
  executor.query.petMembers.findFirst({
    where: and(eq(petMembers.petId, petId), eq(petMembers.userId, userId), isNotNull(petMembers.acceptedAt)),
  })

export const isPetMember = async (userId: string, petId: string, executor: DbOrTx = db): Promise<boolean> =>
  Boolean(await findAcceptedMembership(executor, userId, petId))

export const canEditPetEntries = async (userId: string, petId: string, executor: DbOrTx = db): Promise<boolean> => {
  const membership = await findAcceptedMembership(executor, userId, petId)
  return Boolean(membership && (membership.role === "owner" || membership.role === "editor"))
}

export const canManagePetMembers = async (userId: string, petId: string, executor: DbOrTx = db): Promise<boolean> => {
  const membership = await findAcceptedMembership(executor, userId, petId)
  return Boolean(membership && membership.role === "owner")
}

export const isPetCreator = async (userId: string, petId: string, executor: DbOrTx = db): Promise<boolean> => {
  const pet = await executor.query.pets.findFirst({ where: and(eq(pets.id, petId), eq(pets.createdBy, userId)) })
  return Boolean(pet)
}

/**
 * Mirrors pet_has_accepted_owner_after_member_change: a pet must always keep
 * at least one accepted owner, so an owner's own role/accept change or
 * deletion is rejected if it would leave nobody in charge.
 */
export const petHasAcceptedOwnerAfterMemberChange = async (
  executor: DbOrTx,
  petId: string,
  changedMemberId: string,
  changedRole: string | null,
  changedAcceptedAt: Date | null
): Promise<boolean> => {
  if (changedRole === "owner" && changedAcceptedAt !== null) return true

  const remainingOwner = await executor.query.petMembers.findFirst({
    where: and(
      eq(petMembers.petId, petId),
      ne(petMembers.id, changedMemberId),
      eq(petMembers.role, "owner"),
      isNotNull(petMembers.acceptedAt)
    ),
  })
  return Boolean(remainingOwner)
}
