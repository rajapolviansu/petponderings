import { getRecentFoods, loadHiddenFoods, saveHiddenFoods } from "./recentFoods"

const entries = (...foods: (string | undefined)[]) => foods.map((food) => ({ food }))

describe("getRecentFoods", () => {
  it("returns the first 5 unique trimmed foods, newest first", () => {
    const result = getRecentFoods(entries("A", " B ", "A", "", undefined, "C", "D", "E", "F", "G"))
    expect(result).toEqual(["A", "B", "C", "D", "E"])
  })

  it("filters hidden foods before the limit so the next recent food moves up", () => {
    const result = getRecentFoods(entries("A", "B", "C", "D", "E", "F", "G"), ["B"])
    expect(result).toEqual(["A", "C", "D", "E", "F"])
  })

  it("does not modify the entries", () => {
    const list = entries("A", "B")
    getRecentFoods(list, ["A"])
    expect(list).toEqual(entries("A", "B"))
  })
})

describe("hidden foods storage", () => {
  it("persists hidden foods per pet", () => {
    saveHiddenFoods("pet-1", ["A", "B"])

    expect(loadHiddenFoods("pet-1")).toEqual(["A", "B"])
    expect(loadHiddenFoods("pet-2")).toEqual([])
  })

  it("clears the stored value when the list becomes empty", () => {
    saveHiddenFoods("pet-1", ["A"])
    saveHiddenFoods("pet-1", [])

    expect(loadHiddenFoods("pet-1")).toEqual([])
    expect(window.localStorage.getItem("pp-hidden-foods-pet-1")).toBeNull()
  })

  it("ignores corrupt stored data", () => {
    window.localStorage.setItem("pp-hidden-foods-pet-1", "{nope")
    expect(loadHiddenFoods("pet-1")).toEqual([])
    window.localStorage.setItem("pp-hidden-foods-pet-1", JSON.stringify({ a: 1 }))
    expect(loadHiddenFoods("pet-1")).toEqual([])
  })
})
