import { render, screen, within } from "@testing-library/react"
import PrintableReport from "./PrintableReport"
import type { DiaryEntry } from "../types"

const baseEntry: Omit<DiaryEntry, "id" | "date" | "food" | "care_flags"> = {
  water: 0,
  weight: 0,
  length: 0,
  mood: "Aktiivinen",
  notes: "",
  isShedding: false,
  hasPooped: false,
  calciumGiven: false,
  vitaminGiven: false,
  calciumD3Given: false,
  is_brumating: false,
  medicationGiven: false,
}

describe("PrintableReport species care category counts", () => {
  it("sums each species care flag across entries and lists it in the per-row tags", () => {
    const entries: DiaryEntry[] = [
      { ...baseEntry, id: "e1", date: "2026-01-01", food: "Kalaa", care_flags: { nailsTrimmed: true } },
      {
        ...baseEntry,
        id: "e2",
        date: "2026-01-02",
        food: "Kanaa",
        care_flags: { nailsTrimmed: true, litterBoxCleaned: true }
      },
      { ...baseEntry, id: "e3", date: "2026-01-03", food: "Ei mitään", care_flags: {} }
    ]

    render(
      <PrintableReport entries={entries} dateFrom="2026-01-01" dateTo="2026-01-03" petName="Miuku" petSpecies="cat" />
    )

    // Cat categories: "litterBoxCleaned" -> Hiekkalaatikko (1 entry), "nailsTrimmed" -> Kynnet (2 entries)
    expect(screen.getByText(/kynnet: 2/i)).toBeInTheDocument()
    expect(screen.getByText(/hiekkalaatikko: 1/i)).toBeInTheDocument()

    const kalaaRow = screen.getByText("Kalaa").closest("tr")
    expect(kalaaRow).not.toBeNull()
    expect(within(kalaaRow!).getByText(/kynnet/i)).toBeInTheDocument()
    expect(within(kalaaRow!).queryByText(/hiekkalaatikko/i)).not.toBeInTheDocument()

    const kanaaRow = screen.getByText("Kanaa").closest("tr")
    expect(kanaaRow).not.toBeNull()
    expect(within(kanaaRow!).getByText(/kynnet/i)).toBeInTheDocument()
    expect(within(kanaaRow!).getByText(/hiekkalaatikko/i)).toBeInTheDocument()

    const eiMitaanRow = screen.getByText("Ei mitään").closest("tr")
    expect(eiMitaanRow).not.toBeNull()
    expect(within(eiMitaanRow!).queryByText(/kynnet/i)).not.toBeInTheDocument()
    expect(within(eiMitaanRow!).queryByText(/hiekkalaatikko/i)).not.toBeInTheDocument()
  })

  it("does not show any species care category counts for a species without extra categories", () => {
    const entries: DiaryEntry[] = [
      { ...baseEntry, id: "e1", date: "2026-01-01", food: "Ruohoa", care_flags: { nailsTrimmed: true } }
    ]

    render(
      <PrintableReport entries={entries} dateFrom="2026-01-01" dateTo="2026-01-01" petName="Lisko" petSpecies="lizard" />
    )

    expect(screen.queryByText(/kynnet/i)).not.toBeInTheDocument()
  })
})

describe("PrintableReport weight unit and water tracking by species", () => {
  it("shows a cat's weight converted to kg and hides the water stat and column", () => {
    const entries: DiaryEntry[] = [
      { ...baseEntry, id: "e1", date: "2026-01-01", food: "Kalaa", weight: 4500, care_flags: {} }
    ]

    render(
      <PrintableReport entries={entries} dateFrom="2026-01-01" dateTo="2026-01-01" petName="Miuku" petSpecies="cat" />
    )

    expect(screen.getAllByText(/4\.5 kg/).length).toBeGreaterThan(0)
    expect(screen.queryByText(/vettä keskim\./i)).not.toBeInTheDocument()
    expect(screen.queryByText(/^vesi$/i)).not.toBeInTheDocument()
  })

  it("shows a lizard's weight in grams and keeps the water stat and column", () => {
    const entries: DiaryEntry[] = [
      { ...baseEntry, id: "e1", date: "2026-01-01", food: "Sirkkoja", weight: 45, water: 10, care_flags: {} }
    ]

    render(
      <PrintableReport entries={entries} dateFrom="2026-01-01" dateTo="2026-01-01" petName="Iisko" petSpecies="lizard" />
    )

    expect(screen.getAllByText(/45 g/).length).toBeGreaterThan(0)
    expect(screen.getByText(/vettä keskim\./i)).toBeInTheDocument()
    expect(screen.getByText(/^vesi$/i)).toBeInTheDocument()
  })
})
