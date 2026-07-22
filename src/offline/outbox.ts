import { getOfflineDb, QueuedMutation } from "./db"

export type { QueuedMutation }

type DistributiveOmit<T, K extends keyof any> = T extends any ? Omit<T, K> : never
export type NewQueuedMutation = DistributiveOmit<QueuedMutation, "id" | "createdAt">

/** Emits a "change" event whenever the outbox is mutated, so any component (not just the one
 * that enqueued) can refresh a pending-sync count without prop drilling. */
export const outboxEvents = new EventTarget()

export async function enqueueMutation(mutation: NewQueuedMutation): Promise<QueuedMutation> {
  const db = await getOfflineDb()

  if (mutation.kind === "food-guide-upsert") {
    const tx = db.transaction("outbox", "readwrite")
    const existing = await tx.store.getAll()
    const staleForPet = existing.filter(
      (item) => item.kind === "food-guide-upsert" && item.petId === mutation.petId
    )
    await Promise.all(staleForPet.map((item) => tx.store.delete(item.id)))
    await tx.done
  }

  const queued: QueuedMutation = {
    ...mutation,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString()
  } as QueuedMutation

  await db.add("outbox", queued)
  outboxEvents.dispatchEvent(new Event("change"))
  return queued
}

export async function listQueuedMutations(): Promise<QueuedMutation[]> {
  const db = await getOfflineDb()
  return db.getAllFromIndex("outbox", "createdAt")
}

export async function removeMutation(id: string): Promise<void> {
  const db = await getOfflineDb()
  await db.delete("outbox", id)
  outboxEvents.dispatchEvent(new Event("change"))
}

export async function countQueuedMutations(): Promise<number> {
  const db = await getOfflineDb()
  return db.count("outbox")
}
