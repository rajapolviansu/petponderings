import type { FastifyReply, FastifyRequest } from "fastify"
import { canEditPetEntries, canManagePetMembers, isPetMember } from "../lib/petAccess.js"

const getPetId = (request: FastifyRequest): string => (request.params as { petId: string }).petId

export const requirePetMember = async (request: FastifyRequest, reply: FastifyReply) => {
  const member = await isPetMember(request.userId!, getPetId(request))
  if (!member) {
    reply.code(404).send({ error: "Pet not found" })
  }
}

export const requirePetEditor = async (request: FastifyRequest, reply: FastifyReply) => {
  const canEdit = await canEditPetEntries(request.userId!, getPetId(request))
  if (!canEdit) {
    const member = await isPetMember(request.userId!, getPetId(request))
    reply.code(member ? 403 : 404).send({ error: member ? "Editor role required" : "Pet not found" })
  }
}

export const requirePetOwner = async (request: FastifyRequest, reply: FastifyReply) => {
  const canManage = await canManagePetMembers(request.userId!, getPetId(request))
  if (!canManage) {
    const member = await isPetMember(request.userId!, getPetId(request))
    reply.code(member ? 403 : 404).send({ error: member ? "Owner role required" : "Pet not found" })
  }
}
