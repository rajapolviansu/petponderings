import type { DiaryEntry, Pet, PetMember, PetMemberRole, PetSpecies } from "./types"
import { t } from "./i18n/language"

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
  nickname: string | null
  language: "fi" | "en"
  timeFormat: "24h" | "12h"
}

export interface UserSettingsPayload {
  nickname?: string | null
  language?: "fi" | "en"
  timeFormat?: "24h" | "12h"
}

const rawApiUrl = import.meta.env.VITE_API_URL?.trim()

/**
 * When false, auth cannot work — set VITE_API_URL in .env and restart the dev
 * server. A relative same-origin base (e.g. "/api", see
 * nginx.conf.template) counts as configured too — it just isn't an absolute
 * origin.
 */
export const isApiConfigured = Boolean(rawApiUrl)

const API_BASE_URL = (rawApiUrl || "http://localhost:3001").replace(/\/+$/, "")

const isAbsoluteApiUrl = /^https?:\/\//i.test(API_BASE_URL)

/** Prefixes a server-relative path (e.g. a signed image URL) with the API origin. */
export const apiUrl = (path: string) => `${API_BASE_URL}${path}`

/**
 * Same as apiUrl, but for the WebSocket endpoint. API_BASE_URL is either an
 * absolute origin (http(s) -> ws(s)) or a relative same-origin base such as
 * "/api" (nginx.conf.template reverse-proxies both) — in the latter case
 * there's no scheme/host to rewrite, so they're taken from the page itself.
 */
export const apiWsUrl = (path: string) => {
  if (isAbsoluteApiUrl) return `${API_BASE_URL.replace(/^http/, "ws")}${path}`

  const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:"
  return `${wsProtocol}//${window.location.host}${API_BASE_URL}${path}`
}

function parseJson(text: string): unknown {
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

type UnauthorizedHandler = () => void

let unauthorizedHandler: UnauthorizedHandler | null = null

/**
 * The app registers a handler so an expired cookie session returns to the login
 * view instead of leaving every data call to fail with a 401. Auth routes are
 * excluded: a wrong password also answers 401, and that must not clear the
 * session mid-login.
 */
export const setUnauthorizedHandler = (handler: UnauthorizedHandler | null) => {
  unauthorizedHandler = handler
}

/**
 * The server answers with English messages (e.g. "Pet not found"), so known
 * status codes are translated into the UI language.
 */
export const describeApiError = (error: unknown, fallback = t("apiErrors.unknown")): string => {
  if (!(error instanceof ApiError)) return (error as Error)?.message || fallback

  switch (error.status) {
    case 0:
      return t("apiErrors.noConnection")
    case 401:
      return t("apiErrors.sessionExpired")
    case 403:
      return t("apiErrors.forbidden")
    case 404:
      return t("apiErrors.notFound")
    default:
      return error.message || fallback
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...init, credentials: "include" })
  } catch {
    throw new ApiError(t("apiErrors.noConnection"), 0)
  }

  const body = parseJson(await response.text())

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith("/auth/")) unauthorizedHandler?.()

    const message =
      (body && typeof body === "object" && typeof (body as { error?: unknown }).error === "string"
        ? (body as { error: string }).error
        : null) ?? t("apiErrors.requestFailed", { status: response.status })
    throw new ApiError(message, response.status)
  }

  return body as T
}

const sendJson =
  (method: "POST" | "PUT" | "PATCH") =>
  <T>(path: string, payload: unknown) =>
    apiRequest<T>(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    })

const postJson = sendJson("POST")
const putJson = sendJson("PUT")
const patchJson = sendJson("PATCH")

export const authApi = {
  register: (email: string, password: string) => postJson<{ user: ApiUser }>("/auth/register", { email, password }),

  login: (email: string, password: string) => postJson<{ user: ApiUser }>("/auth/login", { email, password }),

  logout: () => apiRequest<{ ok: true }>("/auth/logout", { method: "POST" }),

  getSession: () => apiRequest<{ user: ApiUser | null }>("/auth/session"),

  updateSettings: (settings: UserSettingsPayload) => patchJson<{ user: ApiUser }>("/auth/me", settings),

  deleteAccount: (password: string) =>
    apiRequest<{ ok: true }>("/auth/me", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password })
    }),

  /** The account's data as a parsed JSON document (GDPR data portability). */
  exportData: () => apiRequest<unknown>("/auth/me/export"),

  requestPasswordReset: (email: string) => postJson<{ ok: true }>("/auth/reset-password", { email }),

  confirmPasswordReset: (token: string, password: string) =>
    postJson<{ ok: true }>("/auth/reset-password", { token, password })
}

/* ---------------------------------------------------------------------------
 * Data APIs
 *
 * The server uses camelCase fields (Drizzle models), while the app's domain
 * types (types.ts) are partly snake_case for historical reasons. The mapping
 * happens here so field renames do not push all the way out into components.
 * ------------------------------------------------------------------------ */

interface ApiPet {
  id: string
  name: string
  species: PetSpecies
  breed: string | null
  age: string | null
  notes: string | null
  createdBy: string
  createdAt: string
  updatedAt: string
}

interface ApiEntry {
  id: string
  petId: string
  userId: string
  date: string
  food: string | null
  weight: string | null
  length: string | null
  mood: string | null
  notes: string | null
  hasPooped: boolean
  isShedding: boolean
  calciumGiven: boolean
  isBrumating: boolean
  water: string | null
  vitaminGiven: boolean
  calciumD3Given: boolean
  medicationGiven: boolean
  medicationName: string | null
  medicationDosage: string | null
  careFlags: Record<string, boolean> | null
  imagePaths: string[] | null
  createdAt: string
}

interface ApiPetMember {
  id: string
  petId: string
  userId: string | null
  email: string | null
  role: PetMemberRole
  acceptedAt: string | null
  createdAt: string
}

export interface ApiFoodGuide {
  petId: string
  userId: string | null
  content: string
  foodLists: unknown
  updatedAt: string
}

/**
 * Drizzle serializes numeric columns as strings. Convert back so reports and
 * filters keep computing as numbers. null is preserved as null: DiaryEntry
 * types these as required numbers, but older rows may have no value, so the
 * same value is kept deliberately.
 */
const toNumber = (value: string | number | null): number =>
  (value === null ? null : Number(value)) as number

const toPet = (row: ApiPet): Pet => ({
  id: row.id,
  name: row.name,
  species: row.species,
  breed: row.breed,
  age: row.age === null ? null : Number(row.age),
  notes: row.notes,
  created_by: row.createdBy,
  created_at: row.createdAt,
  updated_at: row.updatedAt
})

const toDiaryEntry = (row: ApiEntry): DiaryEntry => ({
  id: row.id,
  pet_id: row.petId,
  user_id: row.userId,
  created_at: row.createdAt,
  date: row.date,
  food: row.food as string,
  water: toNumber(row.water),
  weight: toNumber(row.weight),
  length: toNumber(row.length),
  mood: row.mood as string,
  notes: row.notes as string,
  image_paths: row.imagePaths,
  isShedding: row.isShedding,
  hasPooped: row.hasPooped,
  calciumGiven: row.calciumGiven,
  vitaminGiven: row.vitaminGiven,
  calciumD3Given: row.calciumD3Given,
  is_brumating: row.isBrumating,
  medicationGiven: row.medicationGiven,
  medicationName: row.medicationName ?? undefined,
  medicationDosage: row.medicationDosage ?? undefined,
  care_flags: row.careFlags
})

/**
 * The server's zod schemas use .optional() fields, which reject null. Drop
 * missing values entirely so POST falls back to the column default and PATCH
 * leaves the field untouched. NaN is dropped too, so an empty number field
 * does not fail the request with a 400.
 */
const omitEmpty = (payload: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(payload).filter(
      ([, value]) => value !== null && value !== undefined && !(typeof value === "number" && Number.isNaN(value))
    )
  )

const toEntryPayload = (entry: Partial<DiaryEntry>) =>
  omitEmpty({
    date: entry.date,
    food: entry.food,
    weight: entry.weight,
    length: entry.length,
    mood: entry.mood,
    notes: entry.notes,
    hasPooped: entry.hasPooped,
    isShedding: entry.isShedding,
    calciumGiven: entry.calciumGiven,
    isBrumating: entry.is_brumating,
    water: entry.water,
    vitaminGiven: entry.vitaminGiven,
    calciumD3Given: entry.calciumD3Given,
    medicationGiven: entry.medicationGiven,
    medicationName: entry.medicationName,
    medicationDosage: entry.medicationDosage,
    careFlags: entry.care_flags,
    imagePaths: entry.image_paths
  })

export const petsApi = {
  list: async (): Promise<Pet[]> => {
    const { pets } = await apiRequest<{ pets: ApiPet[] }>("/pets")
    return pets.map(toPet)
  },

  create: async (
    name: string,
    species: PetSpecies,
    memberEmails: string[],
    breed?: string,
    age?: number | null
  ): Promise<Pet> => {
    const { pet } = await postJson<{ pet: ApiPet }>(
      "/pets",
      omitEmpty({ name, species, memberEmails, breed: breed || undefined, age })
    )
    return toPet(pet)
  },

  /**
   * A field left out of `updates` (`undefined`) is left unchanged; an empty
   * string (breed/notes) or `null` (age) explicitly clears the stored value
   * — omitEmpty is deliberately not used here, since it would drop those
   * clearing values along with the truly-absent ones.
   */
  update: async (
    petId: string,
    updates: { species?: PetSpecies; breed?: string; age?: number | null; notes?: string }
  ): Promise<Pet> => {
    const payload: Record<string, unknown> = {}
    if (updates.species !== undefined) payload.species = updates.species
    if (updates.breed !== undefined) payload.breed = updates.breed || null
    if (updates.age !== undefined) payload.age = updates.age
    if (updates.notes !== undefined) payload.notes = updates.notes || null

    const { pet } = await patchJson<{ pet: ApiPet }>(`/pets/${petId}`, payload)
    return toPet(pet)
  },

  remove: (petId: string) => apiRequest<{ ok: true }>(`/pets/${petId}`, { method: "DELETE" })
}

export const petMembershipsApi = {
  /** Replaces the claim_pet_memberships_for_current_user RPC. */
  claim: () => apiRequest<{ ok: true }>("/pet-memberships/claim", { method: "POST" })
}

const toPetMember = (row: ApiPetMember): PetMember => ({
  id: row.id,
  pet_id: row.petId,
  user_id: row.userId,
  email: row.email,
  role: row.role,
  accepted_at: row.acceptedAt,
  created_at: row.createdAt
})

export const petMembersApi = {
  list: async (petId: string): Promise<PetMember[]> => {
    const { members } = await apiRequest<{ members: ApiPetMember[] }>(`/pets/${petId}/members`)
    return members.map(toPetMember)
  },

  invite: async (petId: string, email: string, role: PetMemberRole): Promise<PetMember> => {
    const { member } = await postJson<{ member: ApiPetMember }>(`/pets/${petId}/members`, { email, role })
    return toPetMember(member)
  }
}

export const entriesApi = {
  list: async (petId: string): Promise<DiaryEntry[]> => {
    const { entries } = await apiRequest<{ entries: ApiEntry[] }>(`/pets/${petId}/entries`)
    return entries.map(toDiaryEntry)
  },

  /** The client-generated id is sent so later offline-queue edits hit the same row. */
  create: async (petId: string, entry: DiaryEntry): Promise<DiaryEntry> => {
    const { entry: created } = await postJson<{ entry: ApiEntry }>(`/pets/${petId}/entries`, {
      ...toEntryPayload(entry),
      id: entry.id
    })
    return toDiaryEntry(created)
  },

  update: async (petId: string, entryId: string, entry: Partial<DiaryEntry>): Promise<DiaryEntry> => {
    const { entry: updated } = await patchJson<{ entry: ApiEntry }>(
      `/pets/${petId}/entries/${entryId}`,
      toEntryPayload(entry)
    )
    return toDiaryEntry(updated)
  },

  remove: (petId: string, entryId: string) =>
    apiRequest<{ ok: true }>(`/pets/${petId}/entries/${entryId}`, { method: "DELETE" })
}

export const imagesApi = {
  /** Uploads an image for an entry; the entry row must already exist. */
  upload: async (petId: string, entryId: string, file: File): Promise<{ path: string; url: string }> => {
    const formData = new FormData()
    formData.append("file", file)
    const { path, url } = await apiRequest<{ entry: ApiEntry; path: string; url: string }>(
      `/pets/${petId}/entries/${entryId}/images`,
      { method: "POST", body: formData }
    )
    return { path, url }
  },

  /** Returns a short-lived signed path (e.g. "/storage/image?...") for an already-uploaded image. */
  getSignedUrl: (petId: string, entryId: string, path: string): Promise<string> =>
    apiRequest<{ url: string }>(
      `/pets/${petId}/entries/${entryId}/images/signed-url?path=${encodeURIComponent(path)}`
    ).then(({ url }) => url),

  remove: (petId: string, entryId: string, path: string) =>
    apiRequest<{ entry: ApiEntry }>(`/pets/${petId}/entries/${entryId}/images`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path })
    })
}

export interface PushSubscriptionPayload {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

export const pushApi = {
  getPublicKey: () => apiRequest<{ publicKey: string | null }>("/push/public-key"),

  subscribe: (subscription: PushSubscriptionPayload) => postJson<{ ok: true }>("/push/subscribe", subscription),

  unsubscribe: (endpoint: string) =>
    apiRequest<{ ok: true }>("/push/subscribe", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint })
    })
}

export const foodGuideApi = {
  get: async (petId: string): Promise<ApiFoodGuide | null> => {
    const { foodGuide } = await apiRequest<{ foodGuide: ApiFoodGuide | null }>(`/pets/${petId}/food-guide`)
    return foodGuide
  },

  /** The server performs the upsert and sets userId/updatedAt itself. */
  save: async (petId: string, content: string, foodLists: unknown): Promise<ApiFoodGuide> => {
    const { foodGuide } = await putJson<{ foodGuide: ApiFoodGuide }>(`/pets/${petId}/food-guide`, {
      content,
      foodLists
    })
    return foodGuide
  }
}
