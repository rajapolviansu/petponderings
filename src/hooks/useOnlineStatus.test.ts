import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { useOnlineStatus } from "./useOnlineStatus"

describe("useOnlineStatus", () => {
  const originalOnLine = window.navigator.onLine

  beforeEach(() => {
    Object.defineProperty(window.navigator, "onLine", { configurable: true, value: true })
  })

  afterEach(() => {
    Object.defineProperty(window.navigator, "onLine", { configurable: true, value: originalOnLine })
  })

  it("reflects navigator.onLine on mount", () => {
    Object.defineProperty(window.navigator, "onLine", { configurable: true, value: false })
    const { result } = renderHook(() => useOnlineStatus())
    expect(result.current).toBe(false)
  })

  it("flips to false on an offline event and back to true on online", () => {
    const { result } = renderHook(() => useOnlineStatus())
    expect(result.current).toBe(true)

    act(() => {
      window.dispatchEvent(new Event("offline"))
    })
    expect(result.current).toBe(false)

    act(() => {
      window.dispatchEvent(new Event("online"))
    })
    expect(result.current).toBe(true)
  })
})
