import { Readable } from "node:stream"
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3"
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest"

// STORAGE_PROVIDER is read once at module load time (src/env.ts), and other
// test files already import imageStorage.js with the suite's default
// STORAGE_PROVIDER=local before this file runs. vi.resetModules() forces a
// fresh module graph so the dynamic import below picks up the B2 env vars
// stubbed just before it, instead of reusing that already-cached instance.
let saveImageFile: (typeof import("../src/lib/imageStorage.js"))["saveImageFile"]
let readImageFile: (typeof import("../src/lib/imageStorage.js"))["readImageFile"]
let deleteImageFile: (typeof import("../src/lib/imageStorage.js"))["deleteImageFile"]

beforeAll(async () => {
  vi.stubEnv("STORAGE_PROVIDER", "b2")
  vi.stubEnv("B2_ENDPOINT", "https://s3.example-000.backblazeb2.com")
  vi.stubEnv("B2_REGION", "example-000")
  vi.stubEnv("B2_BUCKET", "test-bucket")
  vi.stubEnv("B2_KEY_ID", "test-key-id")
  vi.stubEnv("B2_APPLICATION_KEY", "test-application-key")
  vi.resetModules()
  ;({ saveImageFile, readImageFile, deleteImageFile } = await import("../src/lib/imageStorage.js"))
})

afterEach(() => {
  vi.restoreAllMocks()
})

afterAll(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe("imageStorage with STORAGE_PROVIDER=b2", () => {
  it("saves a file via PutObjectCommand to the configured bucket and key", async () => {
    const send = vi.spyOn(S3Client.prototype, "send").mockResolvedValue({} as never)

    await saveImageFile("pet-1/entry-1/photo.png", Buffer.from("hello"))

    expect(send).toHaveBeenCalledTimes(1)
    const command = send.mock.calls[0][0]
    expect(command).toBeInstanceOf(PutObjectCommand)
    expect(command.input).toMatchObject({
      Bucket: "test-bucket",
      Key: "pet-1/entry-1/photo.png",
      ContentType: "image/png",
    })
  })

  it("reads a file back from GetObjectCommand's response body", async () => {
    vi.spyOn(S3Client.prototype, "send").mockImplementation(async (command) => {
      expect(command).toBeInstanceOf(GetObjectCommand)
      return { Body: Readable.from([Buffer.from("hello")]) } as never
    })

    const data = await readImageFile("pet-1/entry-1/photo.png")
    expect(data?.toString()).toBe("hello")
  })

  it("returns null for a missing object instead of throwing", async () => {
    vi.spyOn(S3Client.prototype, "send").mockRejectedValue(
      Object.assign(new Error("not found"), { name: "NoSuchKey" })
    )

    await expect(readImageFile("pet-1/entry-1/missing.png")).resolves.toBeNull()
  })

  it("rethrows a non-404 error from GetObjectCommand", async () => {
    vi.spyOn(S3Client.prototype, "send").mockRejectedValue(new Error("network down"))

    await expect(readImageFile("pet-1/entry-1/photo.png")).rejects.toThrow("network down")
  })

  it("deletes a file via DeleteObjectCommand", async () => {
    const send = vi.spyOn(S3Client.prototype, "send").mockResolvedValue({} as never)

    await deleteImageFile("pet-1/entry-1/photo.png")

    expect(send).toHaveBeenCalledTimes(1)
    expect(send.mock.calls[0][0]).toBeInstanceOf(DeleteObjectCommand)
  })

  it("swallows a missing-object error when deleting", async () => {
    vi.spyOn(S3Client.prototype, "send").mockRejectedValue(
      Object.assign(new Error("not found"), { name: "NoSuchKey" })
    )

    await expect(deleteImageFile("pet-1/entry-1/missing.png")).resolves.toBeUndefined()
  })

  it("rejects a relative path that tries to escape with '..' before calling B2", async () => {
    const send = vi.spyOn(S3Client.prototype, "send")

    await expect(saveImageFile("../outside.png", Buffer.from("x"))).rejects.toThrow("Invalid storage path")
    expect(send).not.toHaveBeenCalled()
  })
})
