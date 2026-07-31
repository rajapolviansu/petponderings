import { randomUUID } from "node:crypto"
import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import { env } from "../env.js"

// Mirrors the Supabase Storage default upload limit this replaces.
export const MAX_IMAGE_UPLOAD_BYTES = 50 * 1024 * 1024
export const MAX_ENTRY_IMAGES = 3

const EXTENSION_BY_MIME_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
}

export const ALLOWED_IMAGE_MIME_TYPES = Object.keys(EXTENSION_BY_MIME_TYPE)

export const CONTENT_TYPE_BY_EXTENSION: Record<string, string> = Object.fromEntries(
  Object.entries(EXTENSION_BY_MIME_TYPE).map(([mimeType, extension]) => [extension, mimeType])
)

const storageRoot = path.resolve(env.STORAGE_DIR)

const extensionForMimeType = (mimeType: string): string | null => EXTENSION_BY_MIME_TYPE[mimeType] ?? null

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const RIFF_SIGNATURE = Buffer.from("RIFF", "ascii")
const WEBP_SIGNATURE = Buffer.from("WEBP", "ascii")

/**
 * Determines the real image type from file content (magic bytes) rather
 * than the client-supplied multipart Content-Type, which is attacker
 * controlled and must never be trusted for storage/serving decisions.
 */
export const sniffImageMimeType = (data: Buffer): string | null => {
  if (data.length >= 8 && data.subarray(0, 8).equals(PNG_SIGNATURE)) return "image/png"
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return "image/jpeg"
  if (data.length >= 6 && data.subarray(0, 3).toString("ascii") === "GIF") {
    const version = data.subarray(3, 6).toString("ascii")
    if (version === "87a" || version === "89a") return "image/gif"
  }
  if (
    data.length >= 12 &&
    data.subarray(0, 4).equals(RIFF_SIGNATURE) &&
    data.subarray(8, 12).equals(WEBP_SIGNATURE)
  ) {
    return "image/webp"
  }
  return null
}

export const buildImageStoragePath = (petId: string, entryId: string, mimeType: string): string | null => {
  const extension = extensionForMimeType(mimeType)
  if (!extension) return null
  return `${petId}/${entryId}/${randomUUID()}.${extension}`
}

/** Resolves a stored relative path to an absolute path, rejecting traversal outside storageRoot. */
export const resolveImageAbsolutePath = (relativePath: string): string | null => {
  const absolute = path.resolve(storageRoot, relativePath)
  const isWithinRoot = absolute === storageRoot || absolute.startsWith(`${storageRoot}${path.sep}`)
  return isWithinRoot ? absolute : null
}

export const saveImageFile = async (relativePath: string, data: Buffer): Promise<void> => {
  const absolutePath = resolveImageAbsolutePath(relativePath)
  if (!absolutePath) throw new Error("Invalid storage path")

  await mkdir(path.dirname(absolutePath), { recursive: true })
  await writeFile(absolutePath, data)
}

export const readImageFile = async (relativePath: string): Promise<Buffer | null> => {
  const absolutePath = resolveImageAbsolutePath(relativePath)
  if (!absolutePath) return null

  try {
    return await readFile(absolutePath)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null
    throw error
  }
}

export const deleteImageFile = async (relativePath: string): Promise<void> => {
  const absolutePath = resolveImageAbsolutePath(relativePath)
  if (!absolutePath) return

  await rm(absolutePath, { force: true })
}
