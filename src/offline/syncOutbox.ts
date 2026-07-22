import { supabase } from "../supabaseClient"
import { listQueuedMutations, removeMutation } from "./outbox"
import { QueuedMutation } from "./db"

async function applyMutation(mutation: QueuedMutation): Promise<void> {
  switch (mutation.kind) {
    case "entry-insert": {
      const { error } = await supabase
        .from("entries")
        .insert([{ ...mutation.entry, user_id: mutation.userId, pet_id: mutation.petId }])
      if (error) throw error
      return
    }
    case "entry-update": {
      const {
        id,
        user_id: _ignoredUserId,
        pet_id: _ignoredPetId,
        created_at: _ignoredCreatedAt,
        ...payload
      } = mutation.entry
      void _ignoredUserId
      void _ignoredPetId
      void _ignoredCreatedAt

      const { error } = await supabase
        .from("entries")
        .update(payload)
        .eq("id", id)
        .eq("pet_id", mutation.petId)
      if (error) throw error
      return
    }
    case "entry-delete": {
      const { error } = await supabase
        .from("entries")
        .delete()
        .eq("id", mutation.entryId)
        .eq("pet_id", mutation.petId)
      if (error) throw error
      return
    }
    case "food-guide-upsert": {
      const { error } = await supabase.from("food_guide").upsert(
        {
          pet_id: mutation.petId,
          user_id: mutation.userId,
          content: mutation.content,
          food_lists: mutation.foodLists,
          updated_at: mutation.updatedAt
        },
        { onConflict: "pet_id" }
      )
      if (error) throw error
      return
    }
  }
}

/** Only replays mutations queued by this userId — a stuck/failing mutation from one account
 * never blocks another account's queue, and no other account's writes can be replayed under
 * the current session. */
export async function flushOutbox(userId: string): Promise<{ synced: number; remaining: number }> {
  const mutations = await listQueuedMutations(userId)
  let synced = 0

  for (const mutation of mutations) {
    try {
      await applyMutation(mutation)
      await removeMutation(mutation.id)
      synced += 1
    } catch (err) {
      console.warn("Synkronointi keskeytyi, jatketaan myöhemmin:", (err as Error)?.message)
      break
    }
  }

  const remaining = await listQueuedMutations(userId)
  return { synced, remaining: remaining.length }
}
