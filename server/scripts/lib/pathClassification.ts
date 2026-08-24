/**
 * Classifies an `entries.image_paths` value by storage-path shape.
 *
 * "new" mirrors src/utils/resolveStorageImageUrl.ts's parseStoragePath
 * exactly (petId/entryId/filename, i.e. the split has exactly 3 non-empty
 * segments) - anything that shape already resolves in the app.
 *
 * "old-flat" is the pre-migration Supabase Storage shape written by the
 * old frontend (petId/timestamp-uuid.ext, i.e. exactly 2 non-empty
 * segments) - these are candidates for this migration.
 *
 * "unknown" is anything else. It's left untouched: it already doesn't
 * resolve in the app today, and its shape doesn't tell us enough to know
 * where the object might live in Supabase Storage.
 */
export type PathShape = "new" | "old-flat" | "unknown"

export const classifyImagePath = (storagePath: string): PathShape => {
  const segments = storagePath.split("/")
  if (segments.length === 3 && segments[0] && segments[1] && segments[2]) return "new"
  if (segments.length === 2 && segments[0] && segments[1]) return "old-flat"
  return "unknown"
}

export interface OldFlatPath {
  petId: string
  fileName: string
}

export const parseOldFlatPath = (storagePath: string): OldFlatPath | null => {
  if (classifyImagePath(storagePath) !== "old-flat") return null
  const [petId, fileName] = storagePath.split("/")
  return { petId, fileName }
}
