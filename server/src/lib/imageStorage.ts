import { randomUUID } from "node:crypto"
import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3"
import { env } from "../env.js"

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

export const buildPetPhotoStoragePath = (petId: string, mimeType: string): string | null => {
  const extension = extensionForMimeType(mimeType)
  if (!extension) return null
  return `${petId}/profile/${randomUUID()}.${extension}`
}

/** Resolves a stored relative path to an absolute path, rejecting traversal outside storageRoot. */
export const resolveImageAbsolutePath = (relativePath: string): string | null => {
  const absolute = path.resolve(storageRoot, relativePath)
  const isWithinRoot = absolute === storageRoot || absolute.startsWith(`${storageRoot}${path.sep}`)
  return isWithinRoot ? absolute : null
}

// B2 object keys aren't resolved against a local root the way STORAGE_DIR
// paths are, so traversal can't escape anywhere - but relativePath should
// still only ever be a value this module generated (buildImageStoragePath)
// or one an entry's imagePaths already contains, never raw client input.
// Rejecting ".." segments keeps that contract explicit for both providers.
const isWellFormedRelativePath = (relativePath: string): boolean =>
  !relativePath.startsWith("/") && !relativePath.split("/").includes("..")

// Backblaze B2's S3-compatible API is reachable through the standard AWS SDK
// v3 pointed at the bucket's B2 endpoint. forcePathStyle is required because
// B2 endpoints aren't of the form "<bucket>.<endpoint>". Explicit timeouts
// keep a slow/unreachable B2 from holding a request handler open
// indefinitely instead of failing predictably.
const b2Client =
  env.STORAGE_PROVIDER === "b2"
    ? new S3Client({
        endpoint: env.B2_ENDPOINT,
        region: env.B2_REGION,
        forcePathStyle: true,
        credentials: { accessKeyId: env.B2_KEY_ID, secretAccessKey: env.B2_APPLICATION_KEY },
        requestHandler: { connectionTimeout: 5_000, requestTimeout: 15_000 },
      })
    : null

const contentTypeForRelativePath = (relativePath: string): string => {
  const extension = relativePath.split(".").pop()?.toLowerCase() ?? ""
  return CONTENT_TYPE_BY_EXTENSION[extension] ?? "application/octet-stream"
}

const streamToBuffer = async (stream: NodeJS.ReadableStream): Promise<Buffer> => {
  const chunks: Buffer[] = []
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as unknown as Uint8Array))
  }
  return Buffer.concat(chunks)
}

/** True for "object not found" style errors from either S3 or B2's S3-compatible API. */
const isMissingObjectError = (error: unknown): boolean => {
  const name = (error as { name?: string }).name
  const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode
  return name === "NoSuchKey" || name === "NotFound" || status === 404
}

export const saveImageFile = async (relativePath: string, data: Buffer): Promise<void> => {
  if (b2Client) {
    if (!isWellFormedRelativePath(relativePath)) throw new Error("Invalid storage path")

    await b2Client.send(
      new PutObjectCommand({
        Bucket: env.B2_BUCKET,
        Key: relativePath,
        Body: data,
        ContentType: contentTypeForRelativePath(relativePath),
      })
    )
    return
  }

  const absolutePath = resolveImageAbsolutePath(relativePath)
  if (!absolutePath) throw new Error("Invalid storage path")

  await mkdir(path.dirname(absolutePath), { recursive: true })
  await writeFile(absolutePath, data)
}

export const readImageFile = async (relativePath: string): Promise<Buffer | null> => {
  if (b2Client) {
    if (!isWellFormedRelativePath(relativePath)) return null

    try {
      const { Body } = await b2Client.send(new GetObjectCommand({ Bucket: env.B2_BUCKET, Key: relativePath }))
      if (!Body) return null
      return await streamToBuffer(Body as unknown as NodeJS.ReadableStream)
    } catch (error) {
      if (isMissingObjectError(error)) return null
      throw error
    }
  }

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
  if (b2Client) {
    if (!isWellFormedRelativePath(relativePath)) return

    try {
      await b2Client.send(new DeleteObjectCommand({ Bucket: env.B2_BUCKET, Key: relativePath }))
    } catch (error) {
      if (!isMissingObjectError(error)) throw error
    }
    return
  }

  const absolutePath = resolveImageAbsolutePath(relativePath)
  if (!absolutePath) return

  await rm(absolutePath, { force: true })
}
