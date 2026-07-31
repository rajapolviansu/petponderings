import type { FastifyInstance, LightMyRequestResponse } from "fastify"

export const sessionCookie = (response: LightMyRequestResponse): string | undefined => {
  const cookie = response.cookies.find((c) => c.name === "pp_session")
  return cookie ? cookie.value : undefined
}

export const registerUser = async (app: FastifyInstance, email: string, password = "supersecret123") => {
  const response = await app.inject({ method: "POST", url: "/auth/register", payload: { email, password } })
  const cookie = sessionCookie(response)!
  return { response, cookie, userId: response.json().user.id as string }
}

export const authedInject = (
  app: FastifyInstance,
  cookie: string,
  opts: { method: string; url: string; payload?: unknown; headers?: Record<string, string> }
) => app.inject({ ...opts, cookies: { pp_session: cookie } })
