import { useCallback, useEffect, useState } from "react"
import { pushApi } from "../apiClient"

export type PushAvailability = "checking" | "unsupported" | "unconfigured" | NotificationPermission

const isPushSupported = () =>
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window

/** pushManager.subscribe() needs the VAPID key as a raw byte array, not base64url text. */
const urlBase64ToUint8Array = (base64String: string): Uint8Array => {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/")
  const rawData = atob(base64)
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)))
}

/**
 * Manages the Web Push subscription that lets the backend's poop-reminder
 * job (server/src/jobs/poopReminderJob.ts) deliver a notification even while
 * the app is fully closed - unlike PoopReminderBanner's local Notification
 * call, which only fires while a page happens to be open to run it.
 */
export const usePushNotifications = () => {
  const [availability, setAvailability] = useState<PushAvailability>("checking")
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<"subscribe" | "unsubscribe" | null>(null)
  const [vapidPublicKey, setVapidPublicKey] = useState<string | null>(null)

  useEffect(() => {
    if (!isPushSupported()) {
      setAvailability("unsupported")
      return
    }

    let cancelled = false
    void pushApi
      .getPublicKey()
      .then(({ publicKey }) => {
        if (cancelled) return
        if (!publicKey) {
          setAvailability("unconfigured")
          return
        }
        setVapidPublicKey(publicKey)
        setAvailability(Notification.permission)
      })
      .catch((err) => {
        console.error("Failed to fetch the push notification public key", err)
        if (!cancelled) setAvailability("unconfigured")
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (availability !== "granted" || !vapidPublicKey) return
    let cancelled = false
    void navigator.serviceWorker.ready
      .then((registration) => registration.pushManager.getSubscription())
      .then((subscription) => {
        if (!cancelled) setIsSubscribed(Boolean(subscription))
      })
      .catch((err) => {
        // Not surfaced as a UI error: this is a passive background check, and
        // isSubscribed's default (false) is already the safe fallback - the
        // "Enable notifications" button just stays visible.
        console.error("Failed to check for an existing push subscription", err)
      })

    return () => {
      cancelled = true
    }
  }, [availability, vapidPublicKey])

  const enable = useCallback(async () => {
    if (!vapidPublicKey) return
    setIsBusy(true)
    setError(null)
    try {
      const permission = await Notification.requestPermission()
      setAvailability(permission)
      if (permission !== "granted") return

      const registration = await navigator.serviceWorker.ready
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey)
        }))

      try {
        await pushApi.subscribe(subscription.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } })
      } catch (reportError) {
        // The browser is now subscribed at the device level even though the
        // backend never learned about it, which would silently break future
        // reminders (a push to an endpoint the server doesn't know about
        // goes nowhere) - roll the device subscription back too so the two
        // stay consistent and the button offers a clean retry.
        await subscription.unsubscribe().catch(() => {})
        throw reportError
      }

      setIsSubscribed(true)
    } catch {
      setError("subscribe")
    } finally {
      setIsBusy(false)
    }
  }, [vapidPublicKey])

  const disable = useCallback(async () => {
    setIsBusy(true)
    setError(null)
    try {
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()
      if (subscription) {
        await pushApi.unsubscribe(subscription.endpoint)
        await subscription.unsubscribe()
      }
      setIsSubscribed(false)
    } catch {
      setError("unsubscribe")
    } finally {
      setIsBusy(false)
    }
  }, [])

  return { availability, isSubscribed, isBusy, error, enable, disable }
}
