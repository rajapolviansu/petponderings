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
  deleteImageFile: (relativePath: string) => Promise<void>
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
 *
 * Downloads for every image in the row happen first, before any disk
 * write - the row's DB update only ever happens after this function
 * returns, so writing image 1 and then throwing on image 2's *download*
 * would leave a file on disk that nothing points at yet, for no benefit
 * (a retry re-downloads everything anyway). If a *write* itself fails after
 * an earlier one in the same row already succeeded - rarer, but still
 * possible - the ones already written are rolled back so a retry starts
 * from a clean slate instead of leaking untracked files.
 */
export const migrateEntryImagePaths = async (row: EntryImageRow, deps: MigrateEntryDeps): Promise<MigrateEntryResult> => {
  const newImagePaths: string[] = []
  const dangling: string[] = []
  const unsupported: string[] = []
  const planned: { oldPath: string; newPath: string; data: Buffer }[] = []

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

    planned.push({ oldPath: storagePath, newPath, data: downloaded.data })
    newImagePaths.push(newPath)
  }

  const migrated: { oldPath: string; newPath: string }[] = []
  const written: string[] = []
  try {
    for (const plan of planned) {
      await deps.saveImageFile(plan.newPath, plan.data)
      written.push(plan.newPath)
      migrated.push({ oldPath: plan.oldPath, newPath: plan.newPath })
    }
  } catch (error) {
    await Promise.all(written.map((writtenPath) => deps.deleteImageFile(writtenPath).catch(() => {})))
    throw error
  }

  const changed = migrated.length > 0 || dangling.length > 0
  return { newImagePaths, changed, migrated, dangling, unsupported }
}

