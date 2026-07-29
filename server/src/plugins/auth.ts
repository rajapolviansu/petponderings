import type { FastifyReply, FastifyRequest } from "fastify"
import jwt from "jsonwebtoken"
import { env } from "../env.js"

export const AUTH_COOKIE_NAME = "pp_session"
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7 // 7 days

type AuthTokenPayload = { sub: string }

declare module "fastify" {
  interface FastifyRequest {
    userId?: string
  }
}

export const signAuthToken = (userId: string) =>
  jwt.sign({ sub: userId } satisfies AuthTokenPayload, env.JWT_SECRET, { expiresIn: TOKEN_TTL_SECONDS })

export const setAuthCookie = (reply: FastifyReply, token: string) => {
  reply.setCookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: "lax",
    path: "/",
    maxAge: TOKEN_TTL_SECONDS,
  })
}

export const clearAuthCookie = (reply: FastifyReply) => {
  reply.clearCookie(AUTH_COOKIE_NAME, { path: "/" })
}

export const readUserIdFromRequest = (request: FastifyRequest): string | null => {
  const token = request.cookies[AUTH_COOKIE_NAME]
  if (!token) return null

  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload
    return payload.sub
  } catch {
    return null
  }
}

export const requireAuth = async (request: FastifyRequest, reply: FastifyReply) => {
  const userId = readUserIdFromRequest(request)
  if (!userId) {
    reply.code(401).send({ error: "Not authenticated" })
    return
  }
  request.userId = userId
}
