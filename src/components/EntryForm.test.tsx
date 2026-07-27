import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import EntryForm from "./EntryForm"
import type { DiaryEntry } from "../types"

const baseEditingEntry: DiaryEntry = {
  id: "entry-1",
  date: "2026-01-01",
  food: "",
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

describe("EntryForm species-specific care flags", () => {
  it("submits toggled dog care flags inside care_flags on a new entry", async () => {
    const user = userEvent.setup()
    const onAdd = vi.fn()
    render(<EntryForm onAdd={onAdd} petSpecies="dog" />)

    await user.click(screen.getByRole("button", { name: /rokote/i }))
    await user.click(screen.getByRole("button", { name: /kynnet/i }))
    await user.click(screen.getByRole("button", { name: /tallenna päivä/i }))

    expect(onAdd).toHaveBeenCalledTimes(1)
    const submittedEntry = onAdd.mock.calls[0][0] as DiaryEntry
    expect(submittedEntry.care_flags).toEqual(
      expect.objectContaining({ vaccinated: true, nailsTrimmed: true })
    )
  })

  it("does not render species care toggles for a species without extra categories", () => {
    render(<EntryForm onAdd={vi.fn()} petSpecies="other" />)

    expect(screen.queryByRole("button", { name: /rokote/i })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /takin vaihto/i })).not.toBeInTheDocument()
  })

  it("does not render dog/cat toggles for a reptile, and keeps the legacy reptile fields working", () => {
    render(<EntryForm onAdd={vi.fn()} petSpecies="lizard" />)

    expect(screen.getByRole("button", { name: /takin vaihto/i })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /hiekkalaatikko/i })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /rokote/i })).not.toBeInTheDocument()
  })

  it("preserves existing care flags when editing and adds newly toggled ones", async () => {
    const user = userEvent.setup()
    const onUpdate = vi.fn()
    const editingEntry: DiaryEntry = { ...baseEditingEntry, care_flags: { litterBoxCleaned: true } }

    render(<EntryForm editingEntry={editingEntry} onUpdate={onUpdate} petSpecies="cat" />)

    await user.click(screen.getByRole("button", { name: /kynnet/i }))
    await user.click(screen.getByRole("button", { name: /tallenna muutokset/i }))

    expect(onUpdate).toHaveBeenCalledTimes(1)
    const submittedEntry = onUpdate.mock.calls[0][0] as DiaryEntry
    expect(submittedEntry.care_flags).toEqual(
      expect.objectContaining({ litterBoxCleaned: true, nailsTrimmed: true })
    )
  })
})
