import { eq } from "drizzle-orm"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { db } from "../src/db/client.js"
import { entries, pets, pushSubscriptions, users } from "../src/db/schema.js"

const sendNotification = vi.fn()

vi.mock("web-push", () => ({
  default: { setVapidDetails: vi.fn(), sendNotification },
}))

const { runPoopReminderCheck } = await import("../src/jobs/poopReminderJob.js")

const createUser = async (email: string, language: "fi" | "en" = "fi") => {
  const [user] = await db.insert(users).values({ email, passwordHash: "hash", language }).returning()
  return user
}

const createPet = async (name: string, species: string, ownerId: string) => {
  const [pet] = await db.insert(pets).values({ name, species, createdBy: ownerId }).returning()
  return pet
}

const acceptMembership = async (petId: string, userId: string) => {
  const { petMembers } = await import("../src/db/schema.js")
  await db.insert(petMembers).values({ petId, userId, role: "owner", acceptedAt: new Date() })
}

const addPoopEntry = async (petId: string, userId: string, hoursAgo: number) => {
  const [entry] = await db
    .insert(entries)
    .values({
      petId,
      userId,
      date: new Date().toISOString().slice(0, 10),
      hasPooped: true,
      createdAt: new Date(Date.now() - hoursAgo * 60 * 60 * 1000),
    })
    .returning()
  return entry
}

const addSubscription = async (userId: string, endpoint: string) =>
  db.insert(pushSubscriptions).values({ userId, endpoint, p256dh: "p256dh-key", auth: "auth-key" })

beforeEach(() => {
  sendNotification.mockReset()
  sendNotification.mockResolvedValue(undefined)
})

describe("runPoopReminderCheck", () => {
  it("pushes a notification when a cat is overdue past 24 hours", async () => {
    const owner = await createUser("poop-job-cat-owner@example.com")
    const pet = await createPet("Miuku", "cat", owner.id)
    await acceptMembership(pet.id, owner.id)
    await addPoopEntry(pet.id, owner.id, 25)
    await addSubscription(owner.id, "https://push.example.com/job-a")

    await runPoopReminderCheck()

    expect(sendNotification).toHaveBeenCalledTimes(1)
    const [, payload] = sendNotification.mock.calls[0]
    const body = JSON.parse(payload)
    expect(body.body).toContain("Miuku")

    const [updatedPet] = await db.select().from(pets).where(eq(pets.id, pet.id))
    expect(updatedPet.lastPoopReminderSentFor).not.toBeNull()
  })

  it("does not push again for the same overdue entry on a later run", async () => {
    const owner = await createUser("poop-job-dedup-owner@example.com")
    const pet = await createPet("Musti", "cat", owner.id)
    await acceptMembership(pet.id, owner.id)
    await addPoopEntry(pet.id, owner.id, 30)
    await addSubscription(owner.id, "https://push.example.com/job-b")

    await runPoopReminderCheck()
    await runPoopReminderCheck()

    expect(sendNotification).toHaveBeenCalledTimes(1)
  })

  it("does not push when a cat is within the 24 hour threshold", async () => {
    const owner = await createUser("poop-job-fresh-owner@example.com")
    const pet = await createPet("Nuppu", "cat", owner.id)
    await acceptMembership(pet.id, owner.id)
    await addPoopEntry(pet.id, owner.id, 5)
    await addSubscription(owner.id, "https://push.example.com/job-c")

    await runPoopReminderCheck()

    expect(sendNotification).not.toHaveBeenCalled()
  })

  it("still marks the entry as handled when one of several sends fails for a non-410 reason", async () => {
    const owner = await createUser("poop-job-partial-owner@example.com")
    const coOwner = await createUser("poop-job-partial-coowner@example.com")
    const pet = await createPet("Peppi", "cat", owner.id)
    await acceptMembership(pet.id, owner.id)
    await acceptMembership(pet.id, coOwner.id)
    await addPoopEntry(pet.id, owner.id, 25)
    await addSubscription(owner.id, "https://push.example.com/job-partial-fail")
    await addSubscription(coOwner.id, "https://push.example.com/job-partial-ok")

    sendNotification.mockRejectedValueOnce(Object.assign(new Error("service unavailable"), { statusCode: 503 }))

    await runPoopReminderCheck()

    expect(sendNotification).toHaveBeenCalledTimes(2)
    const [updatedPet] = await db.select().from(pets).where(eq(pets.id, pet.id))
    expect(updatedPet.lastPoopReminderSentFor).not.toBeNull()

    // A later run must not re-notify the subscription that already succeeded.
    await runPoopReminderCheck()
    expect(sendNotification).toHaveBeenCalledTimes(2)
  })

  it("deletes a subscription the push service reports as gone (410)", async () => {
    const owner = await createUser("poop-job-gone-owner@example.com")
    const pet = await createPet("Vili", "cat", owner.id)
    await acceptMembership(pet.id, owner.id)
    await addPoopEntry(pet.id, owner.id, 25)
    const endpoint = "https://push.example.com/job-d"
    await addSubscription(owner.id, endpoint)

    sendNotification.mockRejectedValueOnce(Object.assign(new Error("gone"), { statusCode: 410 }))

    await runPoopReminderCheck()

    const rows = await db.query.pushSubscriptions.findMany({ where: eq(pushSubscriptions.endpoint, endpoint) })
    expect(rows).toHaveLength(0)
  })
})
