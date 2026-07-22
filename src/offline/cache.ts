import { cacheKeyFor, getOfflineDb } from "./db"
import { DiaryEntry, Pet } from "../types"

export async function cachePets(userId: string, pets: Pet[]): Promise<void> {
  const db = await getOfflineDb()
  await db.put("pets", { userId, pets, cachedAt: new Date().toISOString() })
}

export async function readCachedPets(userId: string): Promise<Pet[]> {
  const db = await getOfflineDb()
  const record = await db.get("pets", userId)
  return record?.pets ?? []
}

export async function cacheEntries(userId: string, petId: string, entries: DiaryEntry[]): Promise<void> {
  const db = await getOfflineDb()
  await db.put("entries", { cacheKey: cacheKeyFor(userId, petId), userId, petId, entries, cachedAt: new Date().toISOString() })
}

export async function readCachedEntries(userId: string, petId: string): Promise<DiaryEntry[]> {
  const db = await getOfflineDb()
  const record = await db.get("entries", cacheKeyFor(userId, petId))
  return record?.entries ?? []
}

export async function cacheFoodGuide(
  userId: string,
  petId: string,
  content: string,
  foodLists: unknown,
  updatedAt: string | null
): Promise<void> {
  const db = await getOfflineDb()
  await db.put("foodGuides", {
    cacheKey: cacheKeyFor(userId, petId),
    userId,
    petId,
    content,
    foodLists,
    updatedAt,
    cachedAt: new Date().toISOString()
  })
}

export async function readCachedFoodGuide(userId: string, petId: string) {
  const db = await getOfflineDb()
  return db.get("foodGuides", cacheKeyFor(userId, petId))
}
