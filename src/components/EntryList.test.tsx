import { render, screen } from "@testing-library/react"
import EntryList from "./EntryList"
import type { DiaryEntry } from "../types"
import { setTimeFormat } from "../i18n/timeFormat"

const baseEntry: DiaryEntry = {
  id: "entry-1",
  date: "2026-01-01",
  food: "Kuivamuona",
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

const noop = () => {}

describe("EntryList species-specific care badges", () => {
  it("shows a badge for a species care flag that is set", () => {
    render(
      <EntryList
        entries={[{ ...baseEntry, care_flags: { litterBoxCleaned: true } }]}
        editingId={null}
        onEdit={noop}
        onDelete={noop}
        onUpdate={noop}
        petSpecies="cat"
      />
    )

    expect(screen.getByText(/hiekkalaatikko/i)).toBeInTheDocument()
  })

  it("does not show a badge for a flag key that belongs to a different species", () => {
    render(
      <EntryList
        entries={[{ ...baseEntry, care_flags: { litterBoxCleaned: true } }]}
        editingId={null}
        onEdit={noop}
        onDelete={noop}
        onUpdate={noop}
        petSpecies="dog"
      />
    )

    expect(screen.queryByText(/hiekkalaatikko/i)).not.toBeInTheDocument()
  })

  it("does not show a badge when the flag is false", () => {
    render(
      <EntryList
        entries={[{ ...baseEntry, care_flags: { litterBoxCleaned: false } }]}
        editingId={null}
        onEdit={noop}
        onDelete={noop}
        onUpdate={noop}
        petSpecies="cat"
      />
    )

    expect(screen.queryByText(/hiekkalaatikko/i)).not.toBeInTheDocument()
  })
})

describe("EntryList weight unit by species", () => {
  it("shows a cat's stored gram weight converted to kg", () => {
    render(
      <EntryList
        entries={[{ ...baseEntry, weight: 4500 }]}
        editingId={null}
        onEdit={noop}
        onDelete={noop}
        onUpdate={noop}
        petSpecies="cat"
      />
    )

    expect(screen.getByText(/paino: 4\.5 kg/i)).toBeInTheDocument()
  })

  it("shows a lizard's weight in grams, unconverted", () => {
    render(
      <EntryList
        entries={[{ ...baseEntry, weight: 45 }]}
        editingId={null}
        onEdit={noop}
        onDelete={noop}
        onUpdate={noop}
        petSpecies="lizard"
      />
    )

    expect(screen.getByText(/paino: 45 g/i)).toBeInTheDocument()
  })
})

describe("EntryList time format", () => {
  afterEach(() => {
    setTimeFormat("24h")
  })

  it("renders the entry time in 24h form by default", () => {
    render(
      <EntryList
        entries={[{ ...baseEntry, created_at: "2026-01-01T15:30:00.000Z" }]}
        editingId={null}
        onEdit={noop}
        onDelete={noop}
        onUpdate={noop}
        petSpecies="cat"
      />
    )

    expect(screen.getByText(/15[.:]30/)).toBeInTheDocument()
  })

  it("renders the entry time in 12h form when that preference is set", () => {
    setTimeFormat("12h")

    render(
      <EntryList
        entries={[{ ...baseEntry, created_at: "2026-01-01T15:30:00.000Z" }]}
        editingId={null}
        onEdit={noop}
        onDelete={noop}
        onUpdate={noop}
        petSpecies="cat"
      />
    )

    expect(screen.getByText(/03[.:]30/)).toBeInTheDocument()
    expect(screen.queryByText(/15[.:]30/)).not.toBeInTheDocument()
  })
})
