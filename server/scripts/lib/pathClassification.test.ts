import { describe, expect, it } from "vitest"
import { classifyImagePath, parseOldFlatPath } from "./pathClassification.js"

describe("classifyImagePath", () => {
  it("classifies the current server-written shape as new", () => {
    expect(classifyImagePath("pet-1/entry-1/uuid.jpg")).toBe("new")
  })

  it("classifies the pre-migration flat Supabase shape as old-flat", () => {
    expect(classifyImagePath("pet-1/1700000000000-uuid.jpg")).toBe("old-flat")
  })

  it("classifies a bare filename as unknown", () => {
    expect(classifyImagePath("just-a-filename.jpg")).toBe("unknown")
  })

  it("classifies an empty segment as unknown, not new", () => {
    expect(classifyImagePath("pet-1//uuid.jpg")).toBe("unknown")
    expect(classifyImagePath("pet-1/entry-1/")).toBe("unknown")
  })

  it("classifies a path with more than 3 segments as unknown", () => {
    expect(classifyImagePath("pet-1/entry-1/sub/uuid.jpg")).toBe("unknown")
  })

  it("classifies an empty string as unknown", () => {
    expect(classifyImagePath("")).toBe("unknown")
  })
})

describe("parseOldFlatPath", () => {
  it("splits an old-flat path into petId and fileName", () => {
    expect(parseOldFlatPath("pet-1/1700000000000-uuid.jpg")).toEqual({
      petId: "pet-1",
      fileName: "1700000000000-uuid.jpg",
    })
  })

  it("returns null for shapes other than old-flat", () => {
    expect(parseOldFlatPath("pet-1/entry-1/uuid.jpg")).toBeNull()
    expect(parseOldFlatPath("just-a-filename.jpg")).toBeNull()
  })
})
