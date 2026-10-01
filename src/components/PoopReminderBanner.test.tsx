import { render, screen } from "@testing-library/react"
import PoopReminderBanner from "./PoopReminderBanner"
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

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()

describe("PoopReminderBanner", () => {
  it("warns when a dog's last poop was over 48h ago", () => {
    const entries: DiaryEntry[] = [
      { ...baseEntry, id: "e1", date: "2024-01-01", weight: 0, hasPooped: true, created_at: hoursAgo(50) },
    ]

    render(<PoopReminderBanner entries={entries} petId="p1" petName="Roope" petSpecies="dog" />)

    expect(screen.getByRole("status")).toHaveTextContent("Roope")
    expect(screen.getByRole("status")).toHaveTextContent("50")
  })

  it("warns when a cat's last poop was over 24h ago", () => {
    const entries: DiaryEntry[] = [
      { ...baseEntry, id: "e1", date: "2024-01-01", weight: 0, hasPooped: true, created_at: hoursAgo(25) },
    ]

    render(<PoopReminderBanner entries={entries} petId="p1" petName="Miu" petSpecies="cat" />)

    expect(screen.getByRole("status")).toHaveTextContent("Miu")
    expect(screen.getByRole("status")).toHaveTextContent("25")
  })

  it("stays silent for a dog at 30h, below its longer 48h threshold", () => {
    const entries: DiaryEntry[] = [
      { ...baseEntry, id: "e1", date: "2024-01-01", weight: 0, hasPooped: true, created_at: hoursAgo(30) },
    ]

    render(<PoopReminderBanner entries={entries} petId="p1" petName="Roope" petSpecies="dog" />)

    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("stays silent when the last poop was recent", () => {
    const entries: DiaryEntry[] = [
      { ...baseEntry, id: "e1", date: "2024-01-01", weight: 0, hasPooped: true, created_at: hoursAgo(10) },
    ]

    render(<PoopReminderBanner entries={entries} petId="p1" petName="Roope" petSpecies="dog" />)

    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("stays silent for species the reminder doesn't apply to", () => {
    const entries: DiaryEntry[] = [
      { ...baseEntry, id: "e1", date: "2024-01-01", weight: 0, hasPooped: true, created_at: hoursAgo(80) },
    ]

    render(<PoopReminderBanner entries={entries} petId="p1" petName="Iisko" petSpecies="lizard" />)

    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("stays silent when there is no poop entry to compare against", () => {
    const entries: DiaryEntry[] = [{ ...baseEntry, id: "e1", date: "2024-01-01", weight: 0, hasPooped: false }]

    render(<PoopReminderBanner entries={entries} petId="p1" petName="Roope" petSpecies="cat" />)

    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("uses the most recent poop entry among several", () => {
    const entries: DiaryEntry[] = [
      { ...baseEntry, id: "e1", date: "2024-01-01", weight: 0, hasPooped: true, created_at: hoursAgo(90) },
      { ...baseEntry, id: "e2", date: "2024-01-02", weight: 0, hasPooped: true, created_at: hoursAgo(5) },
    ]

    render(<PoopReminderBanner entries={entries} petId="p1" petName="Miu" petSpecies="cat" />)

    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })
})
