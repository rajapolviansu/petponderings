import { DiaryEntry } from "../types"

export const MAX_ENTRY_IMAGES = 3

export function getEntryImagePaths(entry: Pick<DiaryEntry, "image_paths" | "image_path">): string[] {
export function getEntryImagePaths(entry: Pick<DiaryEntry, "image_paths" | "image_path">): string[] {
  if (entry.image_paths?.length) {
    return [...new Set(entry.image_paths.map((path) => path.trim()).filter(Boolean))].slice(0, MAX_ENTRY_IMAGES)
  }

  const legacyPath = entry.image_path?.trim()
  return legacyPath ? [legacyPath] : []
}
  }

  const legacyPath = entry.image_path?.trim()
  return legacyPath ? [legacyPath] : []
}
