import { render, screen } from "@testing-library/react"
import Stats from "./Stats"
import type { DiaryEntry } from "../types"

const baseEntry: Omit<DiaryEntry, "id" | "date" | "weight"> = {
  food: "",
  water: 0,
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

const today = new Date().toISOString().split("T")[0]

describe("Stats weight unit by species", () => {
  it("shows a cat's latest weight converted to kg", () => {
    const entries: DiaryEntry[] = [{ ...baseEntry, id: "e1", date: today, weight: 4500 }]

    render(<Stats entries={entries} petSpecies="cat" />)

    expect(screen.getByText("4.5")).toBeInTheDocument()
    expect(screen.getByText("kg")).toBeInTheDocument()
  })

  it("shows a lizard's latest weight in grams, unconverted", () => {
    const entries: DiaryEntry[] = [{ ...baseEntry, id: "e1", date: today, weight: 45 }]

    render(<Stats entries={entries} petSpecies="lizard" />)

    expect(screen.getByText("45")).toBeInTheDocument()
    expect(screen.getByText("g")).toBeInTheDocument()
  })
})

describe("Stats days since last poop", () => {
  it("shows a dash instead of 0 when no poop has been logged", () => {
    const entries: DiaryEntry[] = [{ ...baseEntry, id: "e1", date: today, weight: 45 }]

    render(<Stats entries={entries} petSpecies="lizard" />)

    expect(screen.getByText("–")).toBeInTheDocument()
  })
})
