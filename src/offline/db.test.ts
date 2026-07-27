import { beforeEach, describe, expect, it } from "vitest"
import { resetOfflineDbForTests } from "./db"
import { cacheEntries, cacheFoodGuide, cachePets, readCachedEntries, readCachedFoodGuide, readCachedPets } from "./cache"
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

const otherUsersPet: Pet = {
  id: "pet-999",
  name: "Salainen lemmikki",
  species: "cat",
  created_by: "user-2",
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
  it("round-trips pets and entries for a user", async () => {
    await cachePets("user-1", [pet])
    expect(await readCachedPets("user-1")).toEqual([pet])

    await cacheEntries("user-1", "pet-1", [entry])
    expect(await readCachedEntries("user-1", "pet-1")).toEqual([entry])
  })

  it("round-trips the food guide for a user", async () => {
    await cacheFoodGuide("user-1", "pet-1", "syö sirkkoja", { safe: [], treats: [], danger: [] }, "2026-01-01T00:00:00.000Z")
    const cached = await readCachedFoodGuide("user-1", "pet-1")
    expect(cached?.content).toBe("syö sirkkoja")
  })

  it("returns empty results when nothing is cached yet", async () => {
    expect(await readCachedPets("user-1")).toEqual([])
    expect(await readCachedEntries("user-1", "unknown-pet")).toEqual([])
    expect(await readCachedFoodGuide("user-1", "unknown-pet")).toBeUndefined()
  })

  it("never leaks one user's cached pets/entries/food guide to another user (shared-browser isolation)", async () => {
    await cachePets("user-2", [otherUsersPet])
    await cacheEntries("user-2", "pet-999", [{ ...entry, id: "entry-999", pet_id: "pet-999" }])
    await cacheFoodGuide("user-2", "pet-999", "user 2's private guide", {}, null)

    // user-1 never cached anything — reading as user-1 must not surface user-2's data.
    expect(await readCachedPets("user-1")).toEqual([])
    expect(await readCachedEntries("user-1", "pet-999")).toEqual([])
    expect(await readCachedFoodGuide("user-1", "pet-999")).toBeUndefined()

    // Even caching user-1's own (different) pet doesn't expose user-2's record.
    await cachePets("user-1", [pet])
    expect(await readCachedPets("user-1")).toEqual([pet])
    expect(await readCachedPets("user-2")).toEqual([otherUsersPet])
  })
})

describe("offline outbox", () => {
  it("lists a user's queued mutations in FIFO (createdAt) order", async () => {
    await enqueueMutation({ kind: "entry-insert", userId: "user-1", petId: "pet-1", entry })
    await enqueueMutation({ kind: "entry-delete", userId: "user-1", petId: "pet-1", entryId: "entry-1" })

    const queued = await listQueuedMutations("user-1")
    expect(queued.map((m) => m.kind)).toEqual(["entry-insert", "entry-delete"])
    expect(await countQueuedMutations("user-1")).toBe(2)
  })

  it("removes a mutation by id", async () => {
    const queued = await enqueueMutation({ kind: "entry-delete", userId: "user-1", petId: "pet-1", entryId: "entry-1" })
    await removeMutation(queued.id)
    expect(await countQueuedMutations("user-1")).toBe(0)
  })

  it("food-guide-upsert enqueue replaces any previously queued upsert for the same user+pet", async () => {
    await enqueueMutation({
      kind: "food-guide-upsert",
      userId: "user-1",
      petId: "pet-1",
      content: "first draft",
      foodLists: {},
      updatedAt: "2026-01-01T00:00:00.000Z"
    })
    await enqueueMutation({
      kind: "food-guide-upsert",
      userId: "user-1",
      petId: "pet-1",
      content: "second draft",
      foodLists: {},
      updatedAt: "2026-01-01T00:01:00.000Z"
    })

    const queued = await listQueuedMutations("user-1")
    expect(queued).toHaveLength(1)
    expect(queued[0].kind).toBe("food-guide-upsert")
    if (queued[0].kind === "food-guide-upsert") {
      expect(queued[0].content).toBe("second draft")
    }
  })

  it("keeps food-guide-upsert mutations for different pets separate", async () => {
    await enqueueMutation({
      kind: "food-guide-upsert",
      userId: "user-1",
      petId: "pet-1",
      content: "pet 1 guide",
      foodLists: {},
      updatedAt: "2026-01-01T00:00:00.000Z"
    })
    await enqueueMutation({
      kind: "food-guide-upsert",
      userId: "user-1",
      petId: "pet-2",
      content: "pet 2 guide",
      foodLists: {},
      updatedAt: "2026-01-01T00:00:00.000Z"
    })

    expect(await countQueuedMutations("user-1")).toBe(2)
  })

  it("does not let a food-guide-upsert from one user replace a queued upsert from another user for the same shared pet", async () => {
    await enqueueMutation({
      kind: "food-guide-upsert",
      userId: "user-1",
      petId: "shared-pet",
      content: "user 1's edit",
      foodLists: {},
      updatedAt: "2026-01-01T00:00:00.000Z"
    })
    await enqueueMutation({
      kind: "food-guide-upsert",
      userId: "user-2",
      petId: "shared-pet",
      content: "user 2's edit",
      foodLists: {},
      updatedAt: "2026-01-01T00:00:00.000Z"
    })

    expect(await listQueuedMutations("user-1")).toHaveLength(1)
    expect(await listQueuedMutations("user-2")).toHaveLength(1)
  })

  it("scopes listing/counting to a single user — one account's queue is invisible to another", async () => {
    await enqueueMutation({ kind: "entry-insert", userId: "user-1", petId: "pet-1", entry })
    await enqueueMutation({ kind: "entry-insert", userId: "user-2", petId: "pet-999", entry: { ...entry, id: "entry-999" } })

    expect(await countQueuedMutations("user-1")).toBe(1)
    expect(await countQueuedMutations("user-2")).toBe(1)

    const user1Mutations = await listQueuedMutations("user-1")
    expect(user1Mutations.every((m) => m.userId === "user-1")).toBe(true)
  })
})
