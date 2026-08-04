export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = "ApiError"
    this.status = status
  }
}

export interface ApiUser {
  id: string
  email: string
}

const rawApiUrl = import.meta.env.VITE_API_URL?.trim()

/** Kun false, autentikaatio ei toimi — täytä .env-tiedostoon VITE_API_URL ja käynnistä dev-palvelin uudelleen. */
export const isApiConfigured = Boolean(rawApiUrl)

const API_BASE_URL = (rawApiUrl || "http://localhost:3001").replace(/\/+$/, "")

function parseJson(text: string): unknown {
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...init, credentials: "include" })
  } catch {
    throw new ApiError("Palvelimeen ei saatu yhteyttä.", 0)
  }

  const body = parseJson(await response.text())

  if (!response.ok) {
    const message =
      (body && typeof body === "object" && typeof (body as { error?: unknown }).error === "string"
        ? (body as { error: string }).error
        : null) ?? `Pyyntö epäonnistui (${response.status}).`
    throw new ApiError(message, response.status)
  }

  return body as T
}

const postJson = <T>(path: string, payload: unknown) =>
  apiRequest<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  })

export const authApi = {
  register: (email: string, password: string) => postJson<{ user: ApiUser }>("/auth/register", { email, password }),

  login: (email: string, password: string) => postJson<{ user: ApiUser }>("/auth/login", { email, password }),

  logout: () => apiRequest<{ ok: true }>("/auth/logout", { method: "POST" }),

  getSession: () => apiRequest<{ user: ApiUser | null }>("/auth/session"),

  requestPasswordReset: (email: string) => postJson<{ ok: true }>("/auth/reset-password", { email }),

  confirmPasswordReset: (token: string, password: string) =>
    postJson<{ ok: true }>("/auth/reset-password", { token, password })
}
