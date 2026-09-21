import { useEffect, useState } from "react"
import { DiaryEntry, PetSpecies } from "../types"
import { useTranslation } from "../i18n/useTranslation"

interface Props {
  entries: DiaryEntry[]
  petId?: string | null
  petName?: string
  petSpecies?: PetSpecies
}

const REMINDER_THRESHOLD_HOURS = 48
const MS_PER_HOUR = 1000 * 60 * 60
const NOTIFIED_STORAGE_KEY_PREFIX = "pp-poop-notified-"

// The species this reminder applies to — dogs and cats poop daily-ish and are
// walked/litter-tended by the owner, so a 48h gap is worth flagging. Other
// species (e.g. reptiles) have their own, much longer, normal rest cycles
// (see Stats' brumation handling), so the same threshold would misfire there.
const REMINDER_SPECIES: PetSpecies[] = ["cat", "dog"]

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
  const [permission, setPermission] = useState<NotificationSupport>(() => getNotificationSupport())

  const lastPoopEntry = petSpecies && REMINDER_SPECIES.includes(petSpecies)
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

  const isOverdue = hoursSincePoop !== null && hoursSincePoop >= REMINDER_THRESHOLD_HOURS

  // Notifies at most once per pet per overdue poop entry (tracked in
  // localStorage), so the reminder doesn't re-fire on every app open/reload
  // while the same entry is still the most recent one.
  useEffect(() => {
    if (!isOverdue || !petId || !lastPoopEntry || permission !== "granted") return

    const storageKey = `${NOTIFIED_STORAGE_KEY_PREFIX}${petId}`
    if (window.localStorage.getItem(storageKey) === lastPoopEntry.id) return

    void showBrowserNotification(
      t("poopReminder.notificationTitle"),
      t("poopReminder.notificationBody", { name: petName ?? "" })
    )
    window.localStorage.setItem(storageKey, lastPoopEntry.id)
  }, [isOverdue, petId, lastPoopEntry?.id, permission, petName, t])

  if (!isOverdue) return null

  const hours = Math.floor(hoursSincePoop as number)

  const requestNotificationPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return
    const result = await Notification.requestPermission()
    setPermission(result)
  }

  return (
    <div
      className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-rose-100 px-4 py-2 text-center text-[11px] font-black uppercase tracking-wider text-rose-700 dark:bg-rose-900/40 dark:text-rose-200"
      role="status"
    >
      <span>{t("poopReminder.message", { name: petName ?? "", hours })}</span>
      {permission === "default" && (
        <button
          type="button"
          onClick={() => void requestNotificationPermission()}
          className="rounded-full bg-white/70 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-rose-700 transition-all hover:bg-white dark:bg-stone-900/40 dark:text-rose-200 dark:hover:bg-stone-900/70"
        >
          {t("poopReminder.enableNotifications")}
        </button>
      )}
    </div>
  )
}

export default PoopReminderBanner
