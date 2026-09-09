export type TimeFormat = "24h" | "12h"

const TIME_FORMAT_STORAGE_KEY = "pp-time-format"

type Listener = () => void

const listeners = new Set<Listener>()

const detectInitialTimeFormat = (): TimeFormat => {
  if (typeof window === "undefined") return "24h"

  const saved = window.localStorage.getItem(TIME_FORMAT_STORAGE_KEY)
  return saved === "12h" ? "12h" : "24h"
}

let currentTimeFormat: TimeFormat = detectInitialTimeFormat()

export const getTimeFormat = (): TimeFormat => currentTimeFormat

export const setTimeFormat = (timeFormat: TimeFormat) => {
  if (timeFormat === currentTimeFormat) return
  currentTimeFormat = timeFormat

  if (typeof window !== "undefined") {
    window.localStorage.setItem(TIME_FORMAT_STORAGE_KEY, timeFormat)
  }

  listeners.forEach((listener) => listener())
}

export const subscribeTimeFormat = (listener: Listener) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** hour12 option for Intl/toLocaleTimeString calls, following the user's time format preference. */
export const getHour12 = (): boolean => currentTimeFormat === "12h"
