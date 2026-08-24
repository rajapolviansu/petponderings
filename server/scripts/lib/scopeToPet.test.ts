import { describe, expect, it } from "vitest"
import { filterOrphansForPet, filterRowsForPet } from "./scopeToPet.js"

describe("filterRowsForPet", () => {
  const rows = [
    { id: "e1", petId: "pet-1", imagePaths: [] },
    { id: "e2", petId: "pet-2", imagePaths: [] },
  ]

  it("returns every row when no petId is given", () => {
    expect(filterRowsForPet(rows, undefined)).toEqual(rows)
  })

  it("keeps only rows belonging to the given pet", () => {
    expect(filterRowsForPet(rows, "pet-2")).toEqual([rows[1]])
  })
})

describe("filterOrphansForPet", () => {
  const orphans = [
    { path: "pet-1/orphan-a.jpg", size: 1, mimetype: "image/jpeg" },
    { path: "pet-2/orphan-b.jpg", size: 1, mimetype: "image/jpeg" },
  ]

  it("returns every orphan when no petId is given", () => {
    expect(filterOrphansForPet(orphans, undefined)).toEqual(orphans)
  })

  it("keeps only orphans whose path is under the given pet's prefix", () => {
    expect(filterOrphansForPet(orphans, "pet-2")).toEqual([orphans[1]])
  })

  it("doesn't match a pet id that's merely a prefix of another pet's folder name", () => {
    const tricky = [{ path: "pet-12/orphan.jpg", size: 1, mimetype: "image/jpeg" }]
    expect(filterOrphansForPet(tricky, "pet-1")).toEqual([])
  })
})
