import { describe, expect, it } from "vitest"
import { buildExportPdf } from "./exportPdf"
import { t } from "../i18n/language"

const data = {
  exportedAt: "2026-10-22T10:00:00.000Z",
  account: { email: "a@example.com", nickname: "Ansu" },
  pets: [
    {
      name: "Aamos 🦎",
      species: "lizard",
      yourRole: "owner",
      entries: [
        { date: "2026-01-01", food: "Sirkat", water: "5", weight: "120", notes: "Söi hyvin ääretöntä", hasPooped: true, images: [{}, {}] },
        { date: "2026-01-02", careFlags: {} }
      ],
      foodGuide: { content: "Ohje", foodLists: { safe: [{ name: "Salaatti", info: "päivittäin" }] } }
    }
  ]
}

describe("buildExportPdf", () => {
  it("produces a PDF document", async () => {
    const blob = await buildExportPdf(data, t, "fi-FI")
    const bytes = new Uint8Array(await blob.arrayBuffer())
    expect(String.fromCharCode(...bytes.slice(0, 5))).toBe("%PDF-")
  })

  it("handles an account without pets or with malformed input", async () => {
    await expect(buildExportPdf({ account: { email: "a@example.com" }, pets: [] }, t, "fi-FI")).resolves.toBeInstanceOf(Blob)
    await expect(buildExportPdf(null, t, "fi-FI")).resolves.toBeInstanceOf(Blob)
  })
})
