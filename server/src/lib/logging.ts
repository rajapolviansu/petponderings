import type { FastifyRequest } from "fastify"

/**
 * Privacy policy: the user's IP address is never logged. Fastify's default
 * request serializer includes `remoteAddress` and `remotePort`, so replace it
 * with one that only keeps what is needed for debugging.
 */
export const serializeRequest = (request: FastifyRequest) => ({
  method: request.method,
  url: request.url.split("?")[0],
  host: request.host,
})
