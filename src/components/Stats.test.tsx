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

describe("Stats poop day counter", () => {
  afterEach(() => vi.useRealTimers())

  const poopEntry = (date: string): DiaryEntry => ({ ...baseEntry, id: "p1", date, weight: 45, hasPooped: true })

  it("shows 0 on the day of the poop and counts calendar days after it, even right after midnight", () => {
    vi.useFakeTimers()
    // 00:30 local time: only 1.5h after midnight, but the poop was yesterday.
    vi.setSystemTime(new Date(2026, 11, 10, 0, 30))

    const { unmount } = render(<Stats entries={[poopEntry("2026-12-10")]} petSpecies="lizard" />)
    expect(screen.getByText("0")).toBeInTheDocument()
    unmount()

    render(<Stats entries={[poopEntry("2026-12-09")]} petSpecies="lizard" />)
    expect(screen.getByText("1")).toBeInTheDocument()
  })

  it("turns red after a day for a cat but not for a lizard", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 10, 12, 0))

    const { unmount } = render(<Stats entries={[poopEntry("2026-12-09")]} petSpecies="cat" />)
    expect(screen.getByText("1")).toHaveClass("text-red-500")
    unmount()

    render(<Stats entries={[poopEntry("2026-12-09")]} petSpecies="lizard" />)
    expect(screen.getByText("1")).not.toHaveClass("text-red-500")
  })
})
