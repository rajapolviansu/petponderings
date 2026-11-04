import { useEffect } from "react"
import { DiaryEntry, PetSpecies } from "../types"
import { useTranslation } from "../i18n/useTranslation"

interface Props {
  entries: DiaryEntry[]
  petId?: string | null
  petName?: string
  petSpecies?: PetSpecies
}

const MS_PER_HOUR = 1000 * 60 * 60
const NOTIFIED_STORAGE_KEY_PREFIX = "pp-poop-notified-"

/**
 * Hours without a hasPooped entry before this species' reminder fires. Cats
 * are litter-tended daily, so a missed day (24h, "vuorokausi") is already
 * worth flagging; dogs get a longer 48h grace period. Other species (e.g.
 * reptiles) have their own, much longer, normal rest cycles (see Stats'
 * brumation handling), so neither threshold applies to them.
 *
 * Mirrors REMINDER_THRESHOLD_HOURS in
 * server/src/jobs/poopReminderJob.ts (the background push equivalent that
 * fires even while the app is closed) - keep both in sync when tuning these.
 */
const REMINDER_THRESHOLD_HOURS: Partial<Record<PetSpecies, number>> = {
  cat: 24,
  dog: 48,
}

type NotificationSupport = "unsupported" | NotificationPermission

const getNotificationSupport = (): NotificationSupport =>
  typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported"

/**
 * Prefers showServiceWorkerNotification (works on mobile browsers that
 * require an active service worker registration for `new Notification`),
 * falling back to the plain Notification constructor. Either path can be
 * unavailable or throw depending on the browser/context — the in-app banner
 * itself never depends on this succeeding.
 */
const showBrowserNotification = async (title: string, body: string) => {
  try {
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      const registration = await navigator.serviceWorker.ready
      await registration.showNotification(title, { body })
      return
    }
  } catch {
    // Fall through to the plain Notification constructor below.
  }

  try {
    new Notification(title, { body })
  } catch {
    // Notifications unavailable in this context — the in-app banner already covers it.
  }
}

const PoopReminderBanner = ({ entries, petId, petName, petSpecies }: Props) => {
  const { t } = useTranslation()
  const permission = getNotificationSupport()

  const thresholdHours = petSpecies ? REMINDER_THRESHOLD_HOURS[petSpecies] : undefined

  const lastPoopEntry = thresholdHours
    ? [...entries]
        .filter((entry) => entry.hasPooped)
        .sort(
          (a, b) =>
            new Date(b.created_at ?? b.date).getTime() - new Date(a.created_at ?? a.date).getTime()
        )[0]
    : undefined

  const hoursSincePoop = lastPoopEntry
    ? (Date.now() - new Date(lastPoopEntry.created_at ?? lastPoopEntry.date).getTime()) / MS_PER_HOUR
    : null

  const isOverdue = hoursSincePoop !== null && thresholdHours !== undefined && hoursSincePoop >= thresholdHours
  const hours = hoursSincePoop !== null ? Math.floor(hoursSincePoop) : null

  // Notifies at most once per pet per overdue poop entry (tracked in
  // localStorage), so the reminder doesn't re-fire on every app open/reload
  // while the same entry is still the most recent one. This only covers the
  // case where the app happens to be open when the entry becomes overdue -
  // the Settings page's "enable notifications" toggle is what lets a
  // notification reach the phone while the app is closed (see
  // usePushNotifications and server/src/jobs/poopReminderJob.ts).
  useEffect(() => {
    if (!isOverdue || !petId || !lastPoopEntry || hours === null || permission !== "granted") return

    const storageKey = `${NOTIFIED_STORAGE_KEY_PREFIX}${petId}`
    if (window.localStorage.getItem(storageKey) === lastPoopEntry.id) return

    void showBrowserNotification(
      t("poopReminder.notificationTitle"),
      t("poopReminder.notificationBody", { name: petName ?? "", hours })
    )
    window.localStorage.setItem(storageKey, lastPoopEntry.id)
  }, [isOverdue, petId, lastPoopEntry?.id, hours, permission, petName, t])

  if (!isOverdue || hours === null) return null

  return (
    <div
      className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-rose-100 px-4 py-2 text-center text-[11px] font-extrabold uppercase tracking-wider text-rose-700 dark:bg-rose-900/40 dark:text-rose-200"
      role="status"
    >
      <span>{t("poopReminder.message", { name: petName ?? "", hours })}</span>
    </div>
  )
}

export default PoopReminderBanner
