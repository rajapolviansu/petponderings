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

describe("EntryForm species-aware food placeholder, weight unit, and water field", () => {
  it("shows a cat-appropriate food placeholder instead of the reptile default", () => {
    render(<EntryForm onAdd={vi.fn()} petSpecies="cat" />)

    expect(screen.getByPlaceholderText(/kuivaruokaa/i)).toBeInTheDocument()
    expect(screen.queryByPlaceholderText(/sirkkoja/i)).not.toBeInTheDocument()
  })

  it("shows a dog-appropriate food placeholder instead of the reptile default", () => {
    render(<EntryForm onAdd={vi.fn()} petSpecies="dog" />)

    expect(screen.getByPlaceholderText(/koiranruokaa/i)).toBeInTheDocument()
  })

  it("keeps the reptile food placeholder for a lizard", () => {
    render(<EntryForm onAdd={vi.fn()} petSpecies="lizard" />)

    expect(screen.getByPlaceholderText(/sirkkoja/i)).toBeInTheDocument()
  })

  it("hides the separate water field for a cat", () => {
    render(<EntryForm onAdd={vi.fn()} petSpecies="cat" />)

    expect(screen.queryByText(/vesi \(ml\)/i)).not.toBeInTheDocument()
  })

  it("keeps the water field for a reptile", () => {
    render(<EntryForm onAdd={vi.fn()} petSpecies="lizard" />)

    expect(screen.getByText(/vesi \(ml\)/i)).toBeInTheDocument()
  })

  it("labels the weight field in kg for a cat and submits it converted to grams", async () => {
    const user = userEvent.setup()
    const onAdd = vi.fn()
    render(<EntryForm onAdd={onAdd} petSpecies="cat" />)

    const weightLabel = screen.getByText(/paino \(kg\)/i)
    const weightInput = weightLabel.nextElementSibling as HTMLInputElement
    await user.clear(weightInput)
    await user.type(weightInput, "4.5")
    await user.click(screen.getByRole("button", { name: /tallenna päivä/i }))

    expect(onAdd).toHaveBeenCalledTimes(1)
    const submittedEntry = onAdd.mock.calls[0][0] as DiaryEntry
    expect(submittedEntry.weight).toBe(4500)
  })

  it("labels the weight field in g for a lizard and submits it unconverted", async () => {
    const user = userEvent.setup()
    const onAdd = vi.fn()
    render(<EntryForm onAdd={onAdd} petSpecies="lizard" />)

    const weightLabel = screen.getByText(/paino \(g\)/i)
    const weightInput = weightLabel.nextElementSibling as HTMLInputElement
    await user.clear(weightInput)
    await user.type(weightInput, "45")
    await user.click(screen.getByRole("button", { name: /tallenna päivä/i }))

    expect(onAdd).toHaveBeenCalledTimes(1)
    const submittedEntry = onAdd.mock.calls[0][0] as DiaryEntry
    expect(submittedEntry.weight).toBe(45)
  })

  it("displays a cat's stored gram weight converted back to kg when editing", () => {
    const editingEntry: DiaryEntry = { ...baseEditingEntry, weight: 4500 }
    render(<EntryForm editingEntry={editingEntry} onUpdate={vi.fn()} petSpecies="cat" />)

    const weightLabel = screen.getByText(/paino \(kg\)/i)
    const weightInput = weightLabel.nextElementSibling as HTMLInputElement
    expect(weightInput.value).toBe("4.5")
  })
})

describe("EntryForm recent food chips", () => {
  it("does not render any chips when no recent foods are given", () => {
    render(<EntryForm onAdd={vi.fn()} petSpecies="cat" />)

    expect(screen.queryByRole("button", { name: "Kuivaruoka" })).not.toBeInTheDocument()
  })

  it("fills the food field and submits it when a recent food chip is clicked", async () => {
    const user = userEvent.setup()
    const onAdd = vi.fn()
    render(<EntryForm onAdd={onAdd} petSpecies="cat" recentFoods={["Kuivaruoka", "Märkäruoka"]} />)

    await user.click(screen.getByRole("button", { name: "Kuivaruoka" }))
    expect(screen.getByPlaceholderText(/kuivaruokaa/i)).toHaveValue("Kuivaruoka")

    await user.click(screen.getByRole("button", { name: /tallenna päivä/i }))

    expect(onAdd).toHaveBeenCalledTimes(1)
    const submittedEntry = onAdd.mock.calls[0][0] as DiaryEntry
    expect(submittedEntry.food).toBe("Kuivaruoka")
  })

  it("removes a recent food chip without selecting it or filling the food input", async () => {
    const user = userEvent.setup()
    const onRemoveRecentFood = vi.fn()
    render(
      <EntryForm
        onAdd={vi.fn()}
        petSpecies="cat"
        recentFoods={["Kuivaruoka", "Märkäruoka"]}
        onRemoveRecentFood={onRemoveRecentFood}
      />
    )

    await user.click(screen.getByRole("button", { name: "Poista ehdotus: Kuivaruoka" }))

    expect(onRemoveRecentFood).toHaveBeenCalledWith("Kuivaruoka")
    expect(screen.getByPlaceholderText(/kuivaruokaa/i)).toHaveValue("")
  })

  it("shows no remove controls when no remove handler is given", () => {
    render(<EntryForm onAdd={vi.fn()} petSpecies="cat" recentFoods={["Kuivaruoka"]} />)

    expect(screen.queryByRole("button", { name: /poista ehdotus/i })).not.toBeInTheDocument()
  })
})
