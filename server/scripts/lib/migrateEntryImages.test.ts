import { describe, expect, it, vi } from "vitest"
import { migrateEntryImagePaths, type MigrateEntryDeps } from "./migrateEntryImages.js"

const JPEG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0x00])

const buildDeps = (overrides: Partial<MigrateEntryDeps> = {}): MigrateEntryDeps => ({
  bucket: "entry_images",
  downloadObject: vi.fn(async () => ({ data: JPEG_BYTES, contentType: "image/jpeg" })),
  sniffImageMimeType: vi.fn(() => "image/jpeg"),
  isAllowedMimeType: vi.fn(() => true),
  buildImageStoragePath: vi.fn((petId, entryId) => `${petId}/${entryId}/new-uuid.jpg`),
  saveImageFile: vi.fn(async () => {}),
  deleteImageFile: vi.fn(async () => {}),
  ...overrides,
})

describe("migrateEntryImagePaths", () => {
  it("downloads and rewrites an old-flat path to the new shape", async () => {
    const deps = buildDeps()
    const row = { id: "entry-1", petId: "pet-1", imagePaths: ["pet-1/1700000000000-uuid.jpg"] }

    const result = await migrateEntryImagePaths(row, deps)

    expect(result.changed).toBe(true)
    expect(result.newImagePaths).toEqual(["pet-1/entry-1/new-uuid.jpg"])
    expect(result.migrated).toEqual([{ oldPath: "pet-1/1700000000000-uuid.jpg", newPath: "pet-1/entry-1/new-uuid.jpg" }])
    expect(result.dangling).toEqual([])
    expect(result.unsupported).toEqual([])
    expect(deps.saveImageFile).toHaveBeenCalledWith("pet-1/entry-1/new-uuid.jpg", JPEG_BYTES)
  })

  it("leaves already-new-shape paths untouched", async () => {
    const deps = buildDeps()
    const row = { id: "entry-1", petId: "pet-1", imagePaths: ["pet-1/entry-1/already-there.jpg"] }

    const result = await migrateEntryImagePaths(row, deps)

    expect(result.changed).toBe(false)
    expect(result.newImagePaths).toEqual(["pet-1/entry-1/already-there.jpg"])
    expect(deps.downloadObject).not.toHaveBeenCalled()
  })

  it("leaves unknown-shape paths untouched and unreported", async () => {
    const deps = buildDeps()
    const row = { id: "entry-1", petId: "pet-1", imagePaths: ["just-a-filename.jpg"] }

    const result = await migrateEntryImagePaths(row, deps)

    expect(result.changed).toBe(false)
    expect(result.newImagePaths).toEqual(["just-a-filename.jpg"])
    expect(result.unsupported).toEqual([])
    expect(deps.downloadObject).not.toHaveBeenCalled()
  })

  it("drops the path (clears the dangling reference) when the object is missing from storage", async () => {
    const deps = buildDeps({ downloadObject: vi.fn(async () => null) })
    const row = { id: "entry-1", petId: "pet-1", imagePaths: ["pet-1/1700000000000-uuid.jpg"] }

    const result = await migrateEntryImagePaths(row, deps)

    expect(result.changed).toBe(true)
    expect(result.newImagePaths).toEqual([])
    expect(result.dangling).toEqual(["pet-1/1700000000000-uuid.jpg"])
    expect(result.migrated).toEqual([])
    expect(deps.saveImageFile).not.toHaveBeenCalled()
  })

  it("falls back to the content-type header when the magic-byte sniff fails", async () => {
    const deps = buildDeps({ sniffImageMimeType: vi.fn(() => null) })
    const row = { id: "entry-1", petId: "pet-1", imagePaths: ["pet-1/1700000000000-uuid.jpg"] }

    const result = await migrateEntryImagePaths(row, deps)

    expect(result.migrated).toHaveLength(1)
  })

  it("leaves the path unchanged (unsupported) when the type can't be determined at all", async () => {
    const deps = buildDeps({ sniffImageMimeType: vi.fn(() => null), isAllowedMimeType: vi.fn(() => false) })
    const row = { id: "entry-1", petId: "pet-1", imagePaths: ["pet-1/1700000000000-uuid.jpg"] }

    const result = await migrateEntryImagePaths(row, deps)

    expect(result.changed).toBe(false)
    expect(result.newImagePaths).toEqual(["pet-1/1700000000000-uuid.jpg"])
    expect(result.unsupported).toEqual(["pet-1/1700000000000-uuid.jpg"])
    expect(deps.saveImageFile).not.toHaveBeenCalled()
  })

  it("processes a mix of shapes and outcomes in one entry independently", async () => {
    const downloadObject = vi.fn(async (_bucket: string, storagePath: string) => {
      if (storagePath === "pet-1/missing.jpg") return null
      return { data: JPEG_BYTES, contentType: "image/jpeg" }
    })
    const deps = buildDeps({ downloadObject })
    const row = {
      id: "entry-1",
      petId: "pet-1",
      imagePaths: ["pet-1/entry-1/already-new.jpg", "pet-1/present.jpg", "pet-1/missing.jpg"],
    }

    const result = await migrateEntryImagePaths(row, deps)

    expect(result.newImagePaths).toEqual(["pet-1/entry-1/already-new.jpg", "pet-1/entry-1/new-uuid.jpg"])
    expect(result.migrated.map((m) => m.oldPath)).toEqual(["pet-1/present.jpg"])
    expect(result.dangling).toEqual(["pet-1/missing.jpg"])
  })

  it("doesn't write any files if a later download in the same row fails", async () => {
    const downloadObject = vi.fn(async (_bucket: string, storagePath: string) => {
      if (storagePath === "pet-1/b.jpg") throw new Error("network error")
      return { data: JPEG_BYTES, contentType: "image/jpeg" }
    })
    const deps = buildDeps({ downloadObject })
    const row = { id: "entry-1", petId: "pet-1", imagePaths: ["pet-1/a.jpg", "pet-1/b.jpg"] }

    await expect(migrateEntryImagePaths(row, deps)).rejects.toThrow("network error")
    expect(deps.saveImageFile).not.toHaveBeenCalled()
  })

  it("rolls back files already written in the same row if a later write fails", async () => {
    let calls = 0
    const buildImageStoragePath = vi.fn((petId: string, entryId: string) => `${petId}/${entryId}/new-${++calls}.jpg`)
    const saveImageFile = vi.fn(async (relativePath: string) => {
      if (relativePath.endsWith("new-2.jpg")) throw new Error("disk full")
    })
    const deleteImageFile = vi.fn(async () => {})
    const deps = buildDeps({ buildImageStoragePath, saveImageFile, deleteImageFile })
    const row = { id: "entry-1", petId: "pet-1", imagePaths: ["pet-1/a.jpg", "pet-1/b.jpg"] }

    await expect(migrateEntryImagePaths(row, deps)).rejects.toThrow("disk full")

    expect(saveImageFile).toHaveBeenCalledTimes(2)
    expect(deleteImageFile).toHaveBeenCalledTimes(1)
    expect(deleteImageFile).toHaveBeenCalledWith("pet-1/entry-1/new-1.jpg")
  })
})
