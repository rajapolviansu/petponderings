import { openDB, type DBSchema, type IDBPDatabase } from "idb"
import { DiaryEntry, Pet } from "../types"

export interface FoodGuideCacheRecord {
  petId: string
  userId: string
  content: string
  foodLists: unknown
  updatedAt: string | null
  cachedAt: string
}

export type QueuedMutation =
  | { id: string; kind: "entry-insert"; petId: string; userId: string; entry: DiaryEntry; createdAt: string }
  | { id: string; kind: "entry-update"; petId: string; entry: DiaryEntry; createdAt: string }
  | { id: string; kind: "entry-delete"; petId: string; entryId: string; createdAt: string }
  | {
      id: string
      kind: "food-guide-upsert"
      petId: string
      userId: string
      content: string
      foodLists: unknown
      updatedAt: string
      createdAt: string
    }

interface OfflineDBSchema extends DBSchema {
  pets: {
    key: string
    value: { key: "all"; pets: Pet[]; cachedAt: string }
  }
  entries: {
    key: string
    value: { petId: string; entries: DiaryEntry[]; cachedAt: string }
  }
  foodGuides: {
    key: string
    value: FoodGuideCacheRecord
  }
  outbox: {
    key: string
    value: QueuedMutation
    indexes: { createdAt: string }
  }
}

const DB_NAME = "pet-ponderings-offline"
const DB_VERSION = 1

let dbPromise: Promise<IDBPDatabase<OfflineDBSchema>> | null = null

export function getOfflineDb(): Promise<IDBPDatabase<OfflineDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<OfflineDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("pets")) {
          db.createObjectStore("pets", { keyPath: "key" })
        }
        if (!db.objectStoreNames.contains("entries")) {
          db.createObjectStore("entries", { keyPath: "petId" })
        }
        if (!db.objectStoreNames.contains("foodGuides")) {
          db.createObjectStore("foodGuides", { keyPath: "petId" })
        }
        if (!db.objectStoreNames.contains("outbox")) {
          const outbox = db.createObjectStore("outbox", { keyPath: "id" })
          outbox.createIndex("createdAt", "createdAt")
        }
      }
    })
  }
  return dbPromise
}

/** Test-only: drops the cached connection so the next getOfflineDb() call reopens fresh. */
export async function resetOfflineDbForTests(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise
    db.close()
    dbPromise = null
  }
}

export type { OfflineDBSchema }
