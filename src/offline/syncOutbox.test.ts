import { ApiError, entriesApi } from "../apiClient"
import { enqueueMutation, listQueuedMutations } from "./outbox"
import { resetOfflineDbForTests } from "./db"
import { flushOutbox } from "./syncOutbox"
import type { DiaryEntry } from "../types"

const USER_ID = "user-1"
const PET_ID = "pet-1"

const entry = (id: string): DiaryEntry => ({
  id,
  date: "2026-01-02",
  food: "Sirkkoja",
  water: 0,
  weight: 0,
  length: 0,
  mood: "Pirteä",
  notes: "",
  isShedding: false,
  hasPooped: false,
  calciumGiven: false,
  vitaminGiven: false,
  calciumD3Given: false,
  is_brumating: false,
  medicationGiven: false
})

describe("flushOutbox", () => {
  beforeEach(async () => {
    indexedDB.deleteDatabase("pet-ponderings-offline")
    await resetOfflineDbForTests()
  })

  it("replays a queued insert through the API and clears it from the queue", async () => {
    await enqueueMutation({ kind: "entry-insert", userId: USER_ID, petId: PET_ID, entry: entry("entry-1") })

    const result = await flushOutbox(USER_ID)

    expect(entriesApi.create).toHaveBeenCalledWith(PET_ID, expect.objectContaining({ id: "entry-1" }))
    expect(result).toEqual({ synced: 1, dropped: 0, remaining: 0 })
  })

  it("drops a replayed insert the server already stored (409) and keeps draining the queue", async () => {
    vi.mocked(entriesApi.create).mockRejectedValueOnce(new ApiError("Entry already exists", 409))
    await enqueueMutation({ kind: "entry-insert", userId: USER_ID, petId: PET_ID, entry: entry("entry-dup") })
    await enqueueMutation({ kind: "entry-insert", userId: USER_ID, petId: PET_ID, entry: entry("entry-next") })

    const result = await flushOutbox(USER_ID)

    expect(result).toEqual({ synced: 1, dropped: 1, remaining: 0 })
  })

  it("drops a queued delete for an entry that is already gone (404)", async () => {
    vi.mocked(entriesApi.remove).mockRejectedValueOnce(new ApiError("Entry not found", 404))
    await enqueueMutation({ kind: "entry-delete", userId: USER_ID, petId: PET_ID, entryId: "entry-gone" })

    const result = await flushOutbox(USER_ID)

    expect(result).toEqual({ synced: 0, dropped: 1, remaining: 0 })
  })

  it("drops a write the user no longer has permission for (403)", async () => {
    vi.mocked(entriesApi.create).mockRejectedValueOnce(new ApiError("Editor role required", 403))
    await enqueueMutation({ kind: "entry-insert", userId: USER_ID, petId: PET_ID, entry: entry("entry-demoted") })

    const result = await flushOutbox(USER_ID)

    expect(result).toEqual({ synced: 0, dropped: 1, remaining: 0 })
  })

  it("keeps the mutation queued when the server is unreachable", async () => {
    vi.mocked(entriesApi.create).mockRejectedValueOnce(new ApiError("Palvelimeen ei saatu yhteyttä.", 0))
    await enqueueMutation({ kind: "entry-insert", userId: USER_ID, petId: PET_ID, entry: entry("entry-offline") })

    const result = await flushOutbox(USER_ID)

    expect(result).toEqual({ synced: 0, dropped: 0, remaining: 1 })
    expect(await listQueuedMutations(USER_ID)).toHaveLength(1)
  })

  it("stops on a 401 so an expired session does not discard queued work", async () => {
    vi.mocked(entriesApi.create).mockRejectedValueOnce(new ApiError("Not authenticated", 401))
    await enqueueMutation({ kind: "entry-insert", userId: USER_ID, petId: PET_ID, entry: entry("entry-401") })

    const result = await flushOutbox(USER_ID)

    expect(result).toEqual({ synced: 0, dropped: 0, remaining: 1 })
  })
})
