/**
 * Minimal Supabase Storage REST client for the one-off image migration
 * script. Deliberately hand-rolled against the plain HTTP API (list/get)
 * instead of depending on @supabase/supabase-js again - that dependency
 * was removed from the app in migration phase 5.6, and this script isn't
 * application code (see server/scripts/README.md).
 *
 * Credentials are passed in explicitly by the caller (CLI flags or a
 * local credentials file, see migrateSupabaseStorageImages.ts) - never
 * read from process.env, so they can't be mistaken for app configuration.
 */
export interface SupabaseStorageCredentials {
  url: string
  serviceRoleKey: string
}

export interface StorageObject {
  path: string
  size: number | null
  mimetype: string | null
}

export interface DownloadedObject {
  data: Buffer
  contentType: string | null
}

interface ListEntry {
  name: string
  id: string | null
  metadata: { size?: number; mimetype?: string } | null
}

const LIST_PAGE_SIZE = 1000
const DEFAULT_REQUEST_TIMEOUT_MS = 30_000

const authHeaders = (creds: SupabaseStorageCredentials): Record<string, string> => ({
  Authorization: `Bearer ${creds.serviceRoleKey}`,
  apikey: creds.serviceRoleKey,
})

const encodeObjectPath = (storagePath: string): string => storagePath.split("/").map(encodeURIComponent).join("/")

export interface SupabaseStorageClient {
  listAllObjects(bucket: string): Promise<StorageObject[]>
  downloadObject(bucket: string, storagePath: string): Promise<DownloadedObject | null>
}

export const createSupabaseStorageClient = (
  creds: SupabaseStorageCredentials,
  requestTimeoutMs: number = DEFAULT_REQUEST_TIMEOUT_MS
): SupabaseStorageClient => {
  const baseUrl = creds.url.replace(/\/$/, "")

  const listFolder = async (bucket: string, prefix: string): Promise<ListEntry[]> => {
    const entries: ListEntry[] = []
    let offset = 0
    for (;;) {
      const response = await fetch(`${baseUrl}/storage/v1/object/list/${encodeURIComponent(bucket)}`, {
        method: "POST",
        headers: { ...authHeaders(creds), "Content-Type": "application/json" },
        body: JSON.stringify({
          prefix,
          limit: LIST_PAGE_SIZE,
          offset,
          sortBy: { column: "name", order: "asc" },
        }),
        // A migration run is unattended for long stretches - a request that
        // never resolves (rather than erroring) would hang it forever.
        signal: AbortSignal.timeout(requestTimeoutMs),
      })
      if (!response.ok) {
        throw new Error(`Supabase Storage list failed for prefix "${prefix}": ${response.status} ${await response.text()}`)
      }
      const page = (await response.json()) as ListEntry[]
      entries.push(...page)
      if (page.length < LIST_PAGE_SIZE) break
      offset += LIST_PAGE_SIZE
    }
    return entries
  }

  const listAllObjects = async (bucket: string): Promise<StorageObject[]> => {
    const results: StorageObject[] = []

    const walk = async (prefix: string): Promise<void> => {
      const entries = await listFolder(bucket, prefix)
      for (const entry of entries) {
        // Supabase Storage represents folders as entries with a null id.
        if (entry.id === null) {
          await walk(`${prefix}${entry.name}/`)
        } else {
          results.push({
            path: `${prefix}${entry.name}`,
            size: entry.metadata?.size ?? null,
            mimetype: entry.metadata?.mimetype ?? null,
          })
        }
      }
    }

    await walk("")
    return results
  }

  const downloadObject = async (bucket: string, storagePath: string): Promise<DownloadedObject | null> => {
    const response = await fetch(`${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodeObjectPath(storagePath)}`, {
      headers: authHeaders(creds),
      signal: AbortSignal.timeout(requestTimeoutMs),
    })
    if (response.status === 404) return null
    if (!response.ok) {
      throw new Error(`Supabase Storage download failed for "${storagePath}": ${response.status} ${await response.text()}`)
    }
    const data = Buffer.from(await response.arrayBuffer())
    return { data, contentType: response.headers.get("content-type") }
  }

  return { listAllObjects, downloadObject }
}
