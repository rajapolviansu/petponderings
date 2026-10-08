export const MAX_RECENT_FOODS = 5

const HIDDEN_FOODS_STORAGE_KEY_PREFIX = "pp-hidden-foods-"

/**
 * The most recently used distinct foods, skipping hidden ones *before* the
 * limit is applied so the next most recent food moves up into a freed slot.
 * Expects `entries` newest first.
 */
export const getRecentFoods = (
  entries: { food?: string }[],
  hiddenFoods: readonly string[] = [],
  limit = MAX_RECENT_FOODS
): string[] => {
  const hidden = new Set(hiddenFoods)
  const seen = new Set<string>()
  const unique: string[] = []
  for (const entry of entries) {
    const food = entry.food?.trim()
    if (!food || seen.has(food) || hidden.has(food)) continue
    seen.add(food)
    unique.push(food)
    if (unique.length >= limit) break
  }
  return unique
}

// Hidden foods are a per-pet display preference only; entries are never touched.
export const loadHiddenFoods = (petId: string | null | undefined): string[] => {
  if (!petId || typeof window === "undefined") return []
  try {
    const parsed = JSON.parse(window.localStorage.getItem(`${HIDDEN_FOODS_STORAGE_KEY_PREFIX}${petId}`) ?? "[]")
    return Array.isArray(parsed) ? parsed.filter((food): food is string => typeof food === "string") : []
  } catch {
    return []
  }
}

export const saveHiddenFoods = (petId: string, hiddenFoods: readonly string[]) => {
  if (typeof window === "undefined") return
  const key = `${HIDDEN_FOODS_STORAGE_KEY_PREFIX}${petId}`
  try {
    if (hiddenFoods.length > 0) {
      window.localStorage.setItem(key, JSON.stringify(hiddenFoods))
    } else {
      window.localStorage.removeItem(key)
    }
  } catch {
    // Storage unavailable or full: the hide just won't survive a reload.
  }
}
