import { getOfflineDb, QueuedMutation } from "./db"

export type { QueuedMutation }

type DistributiveOmit<T, K extends keyof any> = T extends any ? Omit<T, K> : never
export type NewQueuedMutation = DistributiveOmit<QueuedMutation, "id" | "createdAt">

/** Emits a "change" event whenever the outbox is mutated, so any component (not just the one
 * that enqueued) can refresh a pending-sync count without prop drilling. */
export const outboxEvents = new EventTarget()

// Date.toISOString() only has millisecond resolution, so two mutations enqueued in the same
// millisecond (e.g. a quick add-then-delete) would tie on createdAt and could then replay out of
// order, since Array#sort is only stable among *equal* keys as they came out of IndexedDB, not
// necessarily insertion order. A monotonic per-session counter suffix breaks ties deterministically.
let sequenceCounter = 0
function nextCreatedAt(): string {
  const suffix = String(sequenceCounter++).padStart(6, "0")
  return `${new Date().toISOString()}#${suffix}`
}

export async function enqueueMutation(mutation: NewQueuedMutation): Promise<QueuedMutation> {
  const db = await getOfflineDb()

  if (mutation.kind === "food-guide-upsert") {
    const tx = db.transaction("outbox", "readwrite")
    const existingForUser = await tx.store.index("userId").getAll(mutation.userId)
    const staleForPet = existingForUser.filter(
      (item) => item.kind === "food-guide-upsert" && item.petId === mutation.petId
    )
    await Promise.all(staleForPet.map((item) => tx.store.delete(item.id)))
    await tx.done
  }

  const queued: QueuedMutation = {
    ...mutation,
    id: crypto.randomUUID(),
    createdAt: nextCreatedAt()
  } as QueuedMutation

  await db.add("outbox", queued)
  outboxEvents.dispatchEvent(new Event("change"))
  return queued
}

/** Scoped to a single userId so one account's queued writes can never be replayed under, or
 * block the queue of, a different account signed into the same browser. */
export async function listQueuedMutations(userId: string): Promise<QueuedMutation[]> {
  const db = await getOfflineDb()
  const mutations = await db.getAllFromIndex("outbox", "userId", userId)
  return mutations.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

export async function removeMutation(id: string): Promise<void> {
  const db = await getOfflineDb()
  await db.delete("outbox", id)
  outboxEvents.dispatchEvent(new Event("change"))
}

export async function countQueuedMutations(userId: string): Promise<number> {
  const db = await getOfflineDb()
  return db.countFromIndex("outbox", "userId", userId)
}
