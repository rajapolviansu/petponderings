import { ApiError, entriesApi, foodGuideApi } from "../apiClient"
import { listQueuedMutations, removeMutation } from "./outbox"
import { QueuedMutation } from "./db"

/**
 * The mutation can never succeed: 409 means the row is already stored (a retry
 * after a dropped connection), 404 that the target or the whole pet was deleted
 * or the share was revoked, 403 that the role was downgraded to viewer, and
 * 400/422 that the payload itself is rejected by validation — replaying it
 * would fail identically forever. These are removed from the queue so one dead
 * mutation cannot block the rest of it forever.
 */
const isUnrecoverable = (error: unknown) =>
  error instanceof ApiError && [400, 403, 404, 409, 422].includes(error.status)

async function applyMutation(mutation: QueuedMutation): Promise<void> {
  switch (mutation.kind) {
    case "entry-insert":
      await entriesApi.create(mutation.petId, mutation.entry)
      return
    case "entry-update":
      await entriesApi.update(mutation.petId, mutation.entry.id, mutation.entry)
      return
    case "entry-delete":
      await entriesApi.remove(mutation.petId, mutation.entryId)
      return
    case "food-guide-upsert":
      // updatedAt goes unused: the server sets the timestamp and userId itself.
      await foodGuideApi.save(mutation.petId, mutation.content, mutation.foodLists)
      return
  }
}

/** Only replays mutations queued by this userId — a stuck/failing mutation from one account
 * never blocks another account's queue, and no other account's writes can be replayed under
 * the current session. */
export async function flushOutbox(
  userId: string
): Promise<{ synced: number; dropped: number; remaining: number }> {
  const mutations = await listQueuedMutations(userId)
  let synced = 0
  let dropped = 0

  for (const mutation of mutations) {
    try {
      await applyMutation(mutation)
      await removeMutation(mutation.id)
      synced += 1
    } catch (err) {
      if (isUnrecoverable(err)) {
        console.warn("Mutaatiota ei voi enää soveltaa, poistetaan jonosta:", (err as Error)?.message)
        await removeMutation(mutation.id)
        dropped += 1
        continue
      }
      console.warn("Synkronointi keskeytyi, jatketaan myöhemmin:", (err as Error)?.message)
      break
    }
  }

  const remaining = await listQueuedMutations(userId)
  return { synced, dropped, remaining: remaining.length }
}
