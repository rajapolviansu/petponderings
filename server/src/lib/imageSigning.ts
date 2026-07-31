import { createHmac, timingSafeEqual } from "node:crypto"
import { env } from "../env.js"

const SIGNED_URL_TTL_SECONDS = 60 * 60

const sign = (relativePath: string, expiresAt: number): string =>
  createHmac("sha256", env.JWT_SECRET).update(`${relativePath}:${expiresAt}`).digest("hex")

export const buildSignedImageUrl = (relativePath: string, ttlSeconds = SIGNED_URL_TTL_SECONDS): string => {
  const expiresAt = Date.now() + ttlSeconds * 1000
  const signature = sign(relativePath, expiresAt)
  const query = new URLSearchParams({ path: relativePath, expires: String(expiresAt), signature })
  return `/storage/image?${query.toString()}`
}

export const verifySignedImageRequest = (
  relativePath: string,
  expiresAt: number,
  signature: string
): boolean => {
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) return false

  const expectedSignature = sign(relativePath, expiresAt)
  const expectedBuffer = Buffer.from(expectedSignature, "hex")
  const actualBuffer = Buffer.from(signature, "hex")
  if (expectedBuffer.length !== actualBuffer.length) return false

  return timingSafeEqual(expectedBuffer, actualBuffer)
}
