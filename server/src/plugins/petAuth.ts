import type { FastifyReply, FastifyRequest } from "fastify"
import { isPetOwner } from "../lib/petAccess.js"

const getPetId = (request: FastifyRequest): string => (request.params as { petId: string }).petId

/** Rejects with 404 unless the caller owns the pet in the route's `:petId`. */
export const requirePetOwner = async (request: FastifyRequest, reply: FastifyReply) => {
  if (!(await isPetOwner(request.userId!, getPetId(request)))) {
    reply.code(404).send({ error: "Pet not found" })
  }
}
