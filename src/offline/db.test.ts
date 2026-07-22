import { beforeEach, describe, expect, it } from "vitest"
import { resetOfflineDbForTests } from "./db"
import { cacheEntries, cachePets, readCachedEntries, readCachedPets } from "./cache"
import { countQueuedMutations, enqueueMutation, listQueuedMutations, removeMutation } from "./outbox"
import { Pet, DiaryEntry } from "../types"

const pet: Pet = {
  id: "pet-1",
  name: "Iguaani",
  species: "lizard",
  created_by: "user-1",
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z"
}

const entry: DiaryEntry = {
  id: "entry-1",
  pet_id: "pet-1",
  date: "2026-01-01",
  food: "sirkkoja",
  water: 10,
  weight: 100,
  length: 20,
  mood: "Aktiivinen",
  notes: "",
  isShedding: false,
  hasPooped: false,
  calciumGiven: false,
  vitaminGiven: false,
  calciumD3Given: false,
  is_brumating: false,
  medicationGiven: false
}

beforeEach(async () => {
  indexedDB.deleteDatabase("pet-ponderings-offline")
  await resetOfflineDbForTests()
})

describe("offline cache", () => {
  it("round-trips pets and entries", async () => {
    await cachePets([pet])
    expect(await readCachedPets()).toEqual([pet])

    await cacheEntries("pet-1", [entry])
    expect(await readCachedEntries("pet-1")).toEqual([entry])
  })

  it("returns empty arrays when nothing is cached yet", async () => {
    expect(await readCachedPets()).toEqual([])
    expect(await readCachedEntries("unknown-pet")).toEqual([])
  })
})

describe("offline outbox", () => {
  it("lists queued mutations in FIFO (createdAt) order", async () => {
    await enqueueMutation({ kind: "entry-insert", petId: "pet-1", userId: "user-1", entry })
    await enqueueMutation({ kind: "entry-delete", petId: "pet-1", entryId: "entry-1" })

    const queued = await listQueuedMutations()
    expect(queued.map((m) => m.kind)).toEqual(["entry-insert", "entry-delete"])
    expect(await countQueuedMutations()).toBe(2)
  })

  it("removes a mutation by id", async () => {
    const queued = await enqueueMutation({ kind: "entry-delete", petId: "pet-1", entryId: "entry-1" })
    await removeMutation(queued.id)
    expect(await countQueuedMutations()).toBe(0)
  })

  it("food-guide-upsert enqueue replaces any previously queued upsert for the same pet", async () => {
    await enqueueMutation({
      kind: "food-guide-upsert",
      petId: "pet-1",
      userId: "user-1",
      content: "first draft",
      foodLists: {},
      updatedAt: "2026-01-01T00:00:00.000Z"
    })
    await enqueueMutation({
      kind: "food-guide-upsert",
      petId: "pet-1",
      userId: "user-1",
      content: "second draft",
      foodLists: {},
      updatedAt: "2026-01-01T00:01:00.000Z"
    })

    const queued = await listQueuedMutations()
    expect(queued).toHaveLength(1)
    expect(queued[0].kind).toBe("food-guide-upsert")
    if (queued[0].kind === "food-guide-upsert") {
      expect(queued[0].content).toBe("second draft")
    }
  })

  it("keeps food-guide-upsert mutations for different pets separate", async () => {
    await enqueueMutation({
      kind: "food-guide-upsert",
      petId: "pet-1",
      userId: "user-1",
      content: "pet 1 guide",
      foodLists: {},
      updatedAt: "2026-01-01T00:00:00.000Z"
    })
    await enqueueMutation({
      kind: "food-guide-upsert",
      petId: "pet-2",
      userId: "user-1",
      content: "pet 2 guide",
      foodLists: {},
      updatedAt: "2026-01-01T00:00:00.000Z"
    })

    expect(await countQueuedMutations()).toBe(2)
  })
})
