import { openDB, type DBSchema, type IDBPDatabase } from "idb"
import { DiaryEntry, Pet } from "../types"

export interface FoodGuideCacheRecord {
  cacheKey: string
  userId: string
  petId: string
  content: string
  foodLists: unknown
  updatedAt: string | null
  cachedAt: string
}

export type QueuedMutation =
  | { id: string; kind: "entry-insert"; userId: string; petId: string; entry: DiaryEntry; createdAt: string }
  | { id: string; kind: "entry-update"; userId: string; petId: string; entry: DiaryEntry; createdAt: string }
  | { id: string; kind: "entry-delete"; userId: string; petId: string; entryId: string; createdAt: string }
  | {
      id: string
      kind: "food-guide-upsert"
      userId: string
      petId: string
      content: string
      foodLists: unknown
      updatedAt: string
      createdAt: string
    }

/** Every cache/outbox record is namespaced by userId so one account on a shared browser
 * can never see another account's offline data or have its queued writes replayed. */
export function cacheKeyFor(userId: string, petId: string): string {
  return `${userId}:${petId}`
}

interface OfflineDBSchema extends DBSchema {
  pets: {
    key: string
    value: { userId: string; pets: Pet[]; cachedAt: string }
  }
  entries: {
    key: string
    value: { cacheKey: string; userId: string; petId: string; entries: DiaryEntry[]; cachedAt: string }
  }
  foodGuides: {
    key: string
    value: FoodGuideCacheRecord
  }
  outbox: {
    key: string
    value: QueuedMutation
    indexes: { createdAt: string; userId: string }
  }
}

const DB_NAME = "pet-ponderings-offline"
const DB_VERSION = 2

let dbPromise: Promise<IDBPDatabase<OfflineDBSchema>> | null = null

export function getOfflineDb(): Promise<IDBPDatabase<OfflineDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<OfflineDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // v1 stores were not namespaced by userId (a real cross-account data-leak risk on
        // shared browsers) — drop and recreate rather than migrate, since v1 never shipped
        // to production.
        for (const name of Array.from(db.objectStoreNames)) {
          db.deleteObjectStore(name)
        }

        db.createObjectStore("pets", { keyPath: "userId" })
        db.createObjectStore("entries", { keyPath: "cacheKey" })
        db.createObjectStore("foodGuides", { keyPath: "cacheKey" })
        const outbox = db.createObjectStore("outbox", { keyPath: "id" })
        outbox.createIndex("createdAt", "createdAt")
        outbox.createIndex("userId", "userId")
      }
    })
  }
  return dbPromise
}

/** Removes every cached record and queued write belonging to one user (used on account deletion). */
export async function clearOfflineDataForUser(userId: string): Promise<void> {
  const db = await getOfflineDb()
  const tx = db.transaction(["pets", "entries", "foodGuides", "outbox"], "readwrite")
  await tx.objectStore("pets").delete(userId)
  for (const store of ["entries", "foodGuides"] as const) {
    for (const record of await tx.objectStore(store).getAll()) {
      if (record.userId === userId) await tx.objectStore(store).delete(record.cacheKey)
    }
  }
  for (const mutation of await tx.objectStore("outbox").index("userId").getAll(userId)) {
    await tx.objectStore("outbox").delete(mutation.id)
  }
  await tx.done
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
