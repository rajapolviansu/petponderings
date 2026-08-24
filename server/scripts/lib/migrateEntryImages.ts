import { classifyImagePath } from "./pathClassification.js"

export interface EntryImageRow {
  id: string
  petId: string
  imagePaths: string[]
}

export interface MigrateEntryDeps {
  bucket: string
  downloadObject: (bucket: string, storagePath: string) => Promise<{ data: Buffer; contentType: string | null } | null>
  sniffImageMimeType: (data: Buffer) => string | null
  isAllowedMimeType: (mimeType: string) => boolean
  buildImageStoragePath: (petId: string, entryId: string, mimeType: string) => string | null
  saveImageFile: (relativePath: string, data: Buffer) => Promise<void>
}

export interface MigrateEntryResult {
  newImagePaths: string[]
  changed: boolean
  migrated: { oldPath: string; newPath: string }[]
  dangling: string[]
  unsupported: string[]
}

/**
 * Migrates the old-flat-shaped paths in one entry's image_paths to the
 * current <petId>/<entryId>/<uuid>.<ext> layout, downloading each from
 * Supabase Storage and writing it under the backend's STORAGE_DIR.
 *
 * New-shape and unknown-shape paths pass through unchanged - unknown
 * shapes aren't safe to guess at, and are reported separately by the
 * caller (see migrateSupabaseStorageImages.ts).
 */
export const migrateEntryImagePaths = async (row: EntryImageRow, deps: MigrateEntryDeps): Promise<MigrateEntryResult> => {
  const newImagePaths: string[] = []
  const migrated: { oldPath: string; newPath: string }[] = []
  const dangling: string[] = []
  const unsupported: string[] = []

  for (const storagePath of row.imagePaths) {
    if (classifyImagePath(storagePath) !== "old-flat") {
      newImagePaths.push(storagePath)
      continue
    }

    const downloaded = await deps.downloadObject(deps.bucket, storagePath)
    if (!downloaded) {
      dangling.push(storagePath)
      continue
    }

    const sniffed = deps.sniffImageMimeType(downloaded.data)
    const mimeType = sniffed ?? (downloaded.contentType && deps.isAllowedMimeType(downloaded.contentType) ? downloaded.contentType : null)
    const newPath = mimeType ? deps.buildImageStoragePath(row.petId, row.id, mimeType) : null
    if (!mimeType || !newPath) {
      unsupported.push(storagePath)
      newImagePaths.push(storagePath)
      continue
    }

    await deps.saveImageFile(newPath, downloaded.data)
    migrated.push({ oldPath: storagePath, newPath })
    newImagePaths.push(newPath)
  }

  const changed = migrated.length > 0 || dangling.length > 0
  return { newImagePaths, changed, migrated, dangling, unsupported }
}

