import { createHash } from "node:crypto"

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

/**
 * Builds a flat, readable-but-collision-proof filename for a quarantined
 * orphan object (see migrateSupabaseStorageImages.ts). Sanitizing alone
 * isn't enough - distinct paths can normalize to the same string (e.g.
 * "a/b.png" and "a_b.png" both become "a_b.png"), and saveImageFile
 * overwrites silently, so a collision would quietly drop one orphan's
 * bytes. The path hash makes that practically impossible while keeping the
 * sanitized name for a human to recognize at a glance.
 */
export const buildQuarantineFilename = (storagePath: string): string => {
  const hash = createHash("sha256").update(storagePath).digest("hex").slice(0, 12)
  const sanitized = storagePath.replace(/[^a-zA-Z0-9._-]/g, "_")
  return `${hash}_${sanitized}`
}
