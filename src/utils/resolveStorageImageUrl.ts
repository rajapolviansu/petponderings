import { apiUrl, imagesApi } from "../apiClient"

/**
 * The backend writes image paths as "<petId>/<entryId>/<uuid>.<ext>"
 * (server/src/lib/imageStorage.ts#buildImageStoragePath), so the ids needed
 * to look up or delete an image can be read back out of the path itself
 * instead of threading them through every component that renders one.
 * Pre-migration paths (flat "<petId>/<file>" from Supabase Storage) don't
 * match and resolve to null — migrating those images is a separate,
 * out-of-scope task (see docs/SUPABASE_MIGRATION_PLAN.md).
 */
const parseStoragePath = (storagePath: string): { petId: string; entryId: string } | null => {
  const [petId, entryId, ...rest] = storagePath.split("/")
  if (!petId || !entryId || rest.length !== 1) return null
  return { petId, entryId }
}

export async function resolveStorageImageUrl(storagePath: string): Promise<string | null> {
  const trimmedPath = storagePath.trim()
  if (!trimmedPath) return null

  const parsed = parseStoragePath(trimmedPath)
  if (!parsed) return null

  try {
    const signedPath = await imagesApi.getSignedUrl(parsed.petId, parsed.entryId, trimmedPath)
    return apiUrl(signedPath)
  } catch (error) {
    console.error("Kuvan osoitteen haku epäonnistui:", (error as Error)?.message)
    return null
  }
}

export async function removeStorageImagePaths(petId: string, entryId: string, paths: string[]): Promise<void> {
  const trimmedPaths = paths.map((path) => path.trim()).filter(Boolean)
  if (trimmedPaths.length === 0) return

  await Promise.all(
    trimmedPaths.map((path) =>
      imagesApi.remove(petId, entryId, path).catch((error) => {
        console.error("Kuvan poisto epäonnistui:", (error as Error)?.message)
      })
    )
  )
}
