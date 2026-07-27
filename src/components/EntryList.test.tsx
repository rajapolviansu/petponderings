import { render, screen } from "@testing-library/react"
import EntryList from "./EntryList"
import type { DiaryEntry } from "../types"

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
