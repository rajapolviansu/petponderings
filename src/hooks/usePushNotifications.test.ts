import { act, renderHook, waitFor } from "@testing-library/react"
import { pushApi } from "../apiClient"
import { usePushNotifications } from "./usePushNotifications"

const PUBLIC_KEY = "BEl62iUYgUivxIkv69yViEuiBIa1H_wm4Jz4-Yl-2t2MvT9-jU8-3G30tKGGBFbxfM9GLBoaGaa2j1eSY9BUFXA"

/**
 * getSubscription() tracks state so it reflects a subscribe() call made
 * through the same registration - usePushNotifications re-checks it via
 * getSubscription() right after enable() sets availability to "granted"
 * (see its second effect), so a mock that always returns the initial value
 * would race with - and could overwrite - the state enable() just set.
 */
const mockRegistration = (existingSubscription: unknown = null) => {
  let currentSubscription = existingSubscription
  return {
    pushManager: {
      getSubscription: vi.fn(() => Promise.resolve(currentSubscription)),
      subscribe: vi.fn(() => {
        currentSubscription = {
          endpoint: "https://push.example.com/new",
          toJSON: () => ({ endpoint: "https://push.example.com/new", keys: { p256dh: "p256dh-key", auth: "auth-key" } }),
          unsubscribe: vi.fn(() => {
            currentSubscription = null
            return Promise.resolve(true)
          }),
        }
        return Promise.resolve(currentSubscription)
      }),
    },
  }
}

const setServiceWorkerRegistration = (registration: ReturnType<typeof mockRegistration>) => {
  Object.defineProperty(navigator, "serviceWorker", {
    writable: true,
    configurable: true,
    value: { ready: Promise.resolve(registration) },
  })
}

describe("usePushNotifications", () => {
  beforeEach(() => {
    vi.mocked(pushApi.getPublicKey).mockResolvedValue({ publicKey: PUBLIC_KEY })
    vi.mocked(pushApi.subscribe).mockResolvedValue({ ok: true })
    vi.mocked(pushApi.unsubscribe).mockResolvedValue({ ok: true })

    Object.defineProperty(window, "PushManager", { writable: true, configurable: true, value: class {} })
    Object.defineProperty(window, "Notification", {
      writable: true,
      configurable: true,
      value: Object.assign(vi.fn(), {
        permission: "default" as NotificationPermission,
        requestPermission: vi.fn().mockResolvedValue("default"),
      }),
    })
    setServiceWorkerRegistration(mockRegistration())
  })

  it("reports unconfigured when the server has no VAPID public key, without ever touching the service worker", async () => {
    vi.mocked(pushApi.getPublicKey).mockResolvedValue({ publicKey: null })

    const { result } = renderHook(() => usePushNotifications())

    await waitFor(() => expect(result.current.availability).toBe("unconfigured"))
    expect(result.current.isSubscribed).toBe(false)
  })

  it("subscribes via the service worker and reports the subscription to the backend once permission is granted", async () => {
    vi.mocked(window.Notification.requestPermission).mockResolvedValue("granted")

    const { result } = renderHook(() => usePushNotifications())
    await waitFor(() => expect(result.current.availability).toBe("default"))

    await act(async () => {
      await result.current.enable()
    })

    expect(pushApi.subscribe).toHaveBeenCalledWith({
      endpoint: "https://push.example.com/new",
      keys: { p256dh: "p256dh-key", auth: "auth-key" },
    })
    expect(result.current.isSubscribed).toBe(true)
    expect(result.current.error).toBeNull()
  })

  it("surfaces an error and leaves isSubscribed false when reporting the subscription to the backend fails", async () => {
    vi.mocked(window.Notification.requestPermission).mockResolvedValue("granted")
    vi.mocked(pushApi.subscribe).mockRejectedValue(new Error("network error"))

    const { result } = renderHook(() => usePushNotifications())
    await waitFor(() => expect(result.current.availability).toBe("default"))

    await act(async () => {
      await result.current.enable()
    })

    expect(result.current.error).toBe("subscribe")
    expect(result.current.isSubscribed).toBe(false)
  })

  it("does not subscribe when the user denies the permission prompt", async () => {
    vi.mocked(window.Notification.requestPermission).mockResolvedValue("denied")

    const { result } = renderHook(() => usePushNotifications())
    await waitFor(() => expect(result.current.availability).toBe("default"))

    await act(async () => {
      await result.current.enable()
    })

    expect(pushApi.subscribe).not.toHaveBeenCalled()
    expect(result.current.availability).toBe("denied")
    expect(result.current.isSubscribed).toBe(false)
  })

  it("unsubscribes an existing subscription both locally and on the backend", async () => {
    Object.defineProperty(window.Notification, "permission", { value: "granted", configurable: true })
    const existingSubscription = {
      endpoint: "https://push.example.com/existing",
      unsubscribe: vi.fn().mockResolvedValue(true),
    }
    setServiceWorkerRegistration(mockRegistration(existingSubscription))

    const { result } = renderHook(() => usePushNotifications())
    await waitFor(() => expect(result.current.isSubscribed).toBe(true))

    await act(async () => {
      await result.current.disable()
    })

    expect(pushApi.unsubscribe).toHaveBeenCalledWith("https://push.example.com/existing")
    expect(existingSubscription.unsubscribe).toHaveBeenCalled()
    expect(result.current.isSubscribed).toBe(false)
  })
})
