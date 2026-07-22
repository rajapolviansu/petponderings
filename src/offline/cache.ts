import { getOfflineDb } from "./db"
import { DiaryEntry, Pet } from "../types"

export async function cachePets(pets: Pet[]): Promise<void> {
  const db = await getOfflineDb()
  await db.put("pets", { key: "all", pets, cachedAt: new Date().toISOString() })
}

export async function readCachedPets(): Promise<Pet[]> {
  const db = await getOfflineDb()
  const record = await db.get("pets", "all")
  return record?.pets ?? []
}

export async function cacheEntries(petId: string, entries: DiaryEntry[]): Promise<void> {
  const db = await getOfflineDb()
  await db.put("entries", { petId, entries, cachedAt: new Date().toISOString() })
}

export async function readCachedEntries(petId: string): Promise<DiaryEntry[]> {
  const db = await getOfflineDb()
  const record = await db.get("entries", petId)
  return record?.entries ?? []
}

export async function cacheFoodGuide(
  petId: string,
  userId: string,
  content: string,
  foodLists: unknown,
  updatedAt: string | null
): Promise<void> {
  const db = await getOfflineDb()
  await db.put("foodGuides", { petId, userId, content, foodLists, updatedAt, cachedAt: new Date().toISOString() })
}

export async function readCachedFoodGuide(petId: string) {
  const db = await getOfflineDb()
  return db.get("foodGuides", petId)
}
