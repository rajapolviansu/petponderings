import { and, desc, eq, inArray, isNotNull } from "drizzle-orm"
import { db } from "../db/client.js"
import { entries, petMembers, pets, pushSubscriptions, users } from "../db/schema.js"
import { PushSubscriptionGoneError, isPushConfigured, sendPushNotification } from "../lib/webPush.js"

const PUSH_COPY: Record<"fi" | "en", (petName: string, hours: number) => { title: string; body: string }> = {
  fi: (petName, hours) => ({
    title: "Kakkamuistutus",
    body: `${petName} ei ole kakannut ${hours} tuntiin.`,
  }),
  en: (petName, hours) => ({
    title: "Poop reminder",
    body: `${petName} hasn't pooped in ${hours} hours.`,
  }),
}

/**
 * Species this reminder applies to, and how many hours without a hasPooped
 * entry counts as overdue for each. Mirrors REMINDER_SPECIES/thresholds in
 * src/components/PoopReminderBanner.tsx (the in-app equivalent shown while
 * the app is open) - keep both in sync when tuning these.
 */
const REMINDER_THRESHOLD_HOURS: Partial<Record<string, number>> = {
  cat: 24,
  dog: 48,
}

const MS_PER_HOUR = 1000 * 60 * 60
const CHECK_INTERVAL_MS = 15 * 60 * 1000

const findLatestPoopEntry = async (petId: string) =>
  db.query.entries.findFirst({
    where: and(eq(entries.petId, petId), eq(entries.hasPooped, true)),
    orderBy: desc(entries.createdAt),
  })

const acceptedMemberUserIds = async (petId: string): Promise<string[]> => {
  const members = await db.query.petMembers.findMany({
    where: and(eq(petMembers.petId, petId), isNotNull(petMembers.acceptedAt), isNotNull(petMembers.userId)),
  })
  return members.map((member) => member.userId!).filter(Boolean)
}

const notifyPetMembers = async (petId: string, petName: string, hours: number) => {
  const userIds = await acceptedMemberUserIds(petId)
  if (userIds.length === 0) return

  const rows = await db
    .select({ subscription: pushSubscriptions, language: users.language })
    .from(pushSubscriptions)
    .innerJoin(users, eq(users.id, pushSubscriptions.userId))
    .where(inArray(pushSubscriptions.userId, userIds))

  // Every subscription is attempted regardless of whether an earlier one
  // failed, and a failure here never propagates - runPoopReminderCheck always
  // marks the entry as handled once this settles. Letting one bad
  // subscription (a transient network error, not just an expired one) abort
  // the batch would leave the entry unmarked, and the next run would re-push
  // to every member again, including the ones that already got notified.
  await Promise.all(
    rows.map(async ({ subscription, language }) => {
      const copy = PUSH_COPY[language === "en" ? "en" : "fi"](petName, hours)
      try {
        await sendPushNotification(
          { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
          { ...copy, tag: `poop-reminder-${petId}` }
        )
      } catch (error) {
        if (error instanceof PushSubscriptionGoneError) {
          await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, subscription.id))
        } else {
          console.error("Failed to send a poop reminder push notification", error)
        }
      }
    })
  )
}

/**
 * Checks every pet whose species has a reminder threshold and, if its most
 * recent hasPooped entry is overdue, pushes a notification to its accepted
 * members - this is what lets the reminder reach a phone even while the app
 * itself is fully closed (the in-app banner can only fire while a page is
 * open to run its JS). Notifies at most once per overdue entry, tracked via
 * pets.lastPoopReminderSentFor.
 */
export const runPoopReminderCheck = async (): Promise<void> => {
  if (!isPushConfigured) return

  const reminderSpecies = Object.keys(REMINDER_THRESHOLD_HOURS)
  const candidates = await db.query.pets.findMany({ where: inArray(pets.species, reminderSpecies) })

  for (const pet of candidates) {
    const thresholdHours = REMINDER_THRESHOLD_HOURS[pet.species]
    if (!thresholdHours) continue

    const latestPoop = await findLatestPoopEntry(pet.id)
    if (!latestPoop) continue

    const hoursSince = (Date.now() - new Date(latestPoop.createdAt).getTime()) / MS_PER_HOUR
    if (hoursSince < thresholdHours) continue
    if (pet.lastPoopReminderSentFor === latestPoop.id) continue

    await notifyPetMembers(pet.id, pet.name, Math.floor(hoursSince))
    await db.update(pets).set({ lastPoopReminderSentFor: latestPoop.id }).where(eq(pets.id, pet.id))
  }
}

export const startPoopReminderJob = (): void => {
  if (!isPushConfigured) return

  setInterval(() => {
    runPoopReminderCheck().catch((error) => console.error("poop reminder job failed", error))
  }, CHECK_INTERVAL_MS)
}
