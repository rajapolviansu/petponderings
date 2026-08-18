import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// This file exercises the real module — every other test file relies on the
// global mock registered in test/setup.ts, so it must be turned off here.
vi.unmock("./realtimeClient")

const OPEN = 1
const CLOSED = 3

class FakeWebSocket {
  static instances: FakeWebSocket[] = []
  static CONNECTING = 0
  static OPEN = OPEN
  static CLOSING = 2
  static CLOSED = CLOSED

  url: string
  readyState = FakeWebSocket.CONNECTING
  sent: string[] = []
  onopen: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  onerror: (() => void) | null = null
  onclose: (() => void) | null = null

  constructor(url: string) {
    this.url = url
    FakeWebSocket.instances.push(this)
  }

  send(data: string) {
    this.sent.push(data)
  }

  close() {
    this.readyState = CLOSED
    this.onclose?.()
  }

  // Test helpers — a real socket would call these itself.
  triggerOpen() {
    this.readyState = OPEN
    this.onopen?.()
  }

  triggerMessage(data: unknown) {
    this.onmessage?.({ data: JSON.stringify(data) })
  }

  triggerClose() {
    this.readyState = CLOSED
    this.onclose?.()
  }
}

let realtimeClient: typeof import("./realtimeClient")

beforeEach(async () => {
  vi.resetModules()
  vi.useFakeTimers()
  FakeWebSocket.instances = []
  vi.stubGlobal("WebSocket", FakeWebSocket)
  Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true })
  realtimeClient = await import("./realtimeClient")
})

afterEach(() => {
  // Stops this test's module from reacting to future online/offline events
  // dispatched by a later test — the module registers its listeners on the
  // shared jsdom `window` for as long as the process lives.
  realtimeClient.disconnectRealtime()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const latestSocket = () => FakeWebSocket.instances[FakeWebSocket.instances.length - 1]

describe("connectRealtime", () => {
  it("opens exactly one socket to the /realtime endpoint", () => {
    realtimeClient.connectRealtime()
    expect(FakeWebSocket.instances).toHaveLength(1)
    expect(latestSocket().url).toBe("ws://localhost:3001/realtime")
  })

  it("is idempotent — calling it again while already connecting doesn't open a second socket", () => {
    realtimeClient.connectRealtime()
    realtimeClient.connectRealtime()
    expect(FakeWebSocket.instances).toHaveLength(1)
  })
})

describe("joinPetRoom", () => {
  it("sends a single join once the socket opens, no matter how many listeners joined the same pet", () => {
    realtimeClient.connectRealtime()
    const leaveA = realtimeClient.joinPetRoom("pet-1")
    const leaveB = realtimeClient.joinPetRoom("pet-1")
    latestSocket().triggerOpen()

    const joinFrames = latestSocket().sent.filter((frame) => JSON.parse(frame).type === "join")
    expect(joinFrames).toEqual([JSON.stringify({ type: "join", petId: "pet-1" })])

    leaveA()
    leaveB()
  })

  it("only sends leave once every joiner for that pet has released it", () => {
    realtimeClient.connectRealtime()
    const leaveA = realtimeClient.joinPetRoom("pet-1")
    const leaveB = realtimeClient.joinPetRoom("pet-1")
    latestSocket().triggerOpen()
    latestSocket().sent = []

    leaveA()
    expect(latestSocket().sent).toEqual([])

    leaveB()
    expect(latestSocket().sent).toEqual([JSON.stringify({ type: "leave", petId: "pet-1" })])
  })
})

describe("onRealtimeChange", () => {
  it("delivers change messages to registered listeners", () => {
    realtimeClient.connectRealtime()
    latestSocket().triggerOpen()

    const onChange = vi.fn()
    const unsubscribe = realtimeClient.onRealtimeChange(onChange)

    latestSocket().triggerMessage({ type: "change", table: "entries", petId: "pet-1" })
    expect(onChange).toHaveBeenCalledWith({ type: "change", table: "entries", petId: "pet-1" })

    unsubscribe()
    latestSocket().triggerMessage({ type: "change", table: "entries", petId: "pet-1" })
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it("ignores malformed frames instead of throwing", () => {
    realtimeClient.connectRealtime()
    latestSocket().triggerOpen()

    const onChange = vi.fn()
    realtimeClient.onRealtimeChange(onChange)

    expect(() => latestSocket().onmessage?.({ data: "not json" })).not.toThrow()
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe("reconnect with backoff", () => {
  it("reopens a socket after a delay once the connection drops", () => {
    realtimeClient.connectRealtime()
    latestSocket().triggerOpen()
    latestSocket().triggerClose()

    expect(FakeWebSocket.instances).toHaveLength(1)
    vi.advanceTimersByTime(1000)
    expect(FakeWebSocket.instances).toHaveLength(2)
  })

  it("rejoins previously-joined rooms once the reconnected socket opens", () => {
    realtimeClient.connectRealtime()
    latestSocket().triggerOpen()
    realtimeClient.joinPetRoom("pet-1")
    latestSocket().triggerClose()
    vi.advanceTimersByTime(1000)

    const reconnected = latestSocket()
    expect(reconnected).not.toBe(FakeWebSocket.instances[0])
    reconnected.triggerOpen()

    expect(reconnected.sent).toEqual([JSON.stringify({ type: "join", petId: "pet-1" })])
  })

  it("backs off longer after repeated failures instead of retrying immediately", () => {
    // Pin out the jitter (0.5-1.0x the base delay) so the elapsed-time assertions are exact.
    vi.spyOn(Math, "random").mockReturnValue(1)

    realtimeClient.connectRealtime()
    latestSocket().triggerClose() // never opened — first failure
    expect(FakeWebSocket.instances).toHaveLength(1)

    vi.advanceTimersByTime(999)
    expect(FakeWebSocket.instances).toHaveLength(1) // first retry waits ~1s, not instant

    vi.advanceTimersByTime(1)
    expect(FakeWebSocket.instances).toHaveLength(2)

    latestSocket().triggerClose() // second failure — backoff should now be longer
    vi.advanceTimersByTime(1999)
    expect(FakeWebSocket.instances).toHaveLength(2) // ~2s window not elapsed yet

    vi.advanceTimersByTime(1)
    expect(FakeWebSocket.instances).toHaveLength(3)
  })
})

describe("browser online/offline", () => {
  it("closes the socket immediately on 'offline' without scheduling a reconnect", () => {
    realtimeClient.connectRealtime()
    latestSocket().triggerOpen()

    Object.defineProperty(window.navigator, "onLine", { value: false, configurable: true })
    window.dispatchEvent(new Event("offline"))

    expect(latestSocket().readyState).toBe(CLOSED)
    vi.advanceTimersByTime(60_000)
    expect(FakeWebSocket.instances).toHaveLength(1) // no reconnect attempts while offline
  })

  it("reconnects right away on 'online' instead of waiting for the backoff timer", () => {
    realtimeClient.connectRealtime()
    latestSocket().triggerOpen()

    Object.defineProperty(window.navigator, "onLine", { value: false, configurable: true })
    window.dispatchEvent(new Event("offline"))

    Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true })
    window.dispatchEvent(new Event("online"))

    expect(FakeWebSocket.instances).toHaveLength(2)
  })
})

describe("disconnectRealtime", () => {
  it("closes the socket and forgets joined rooms so a later connect starts clean", () => {
    realtimeClient.connectRealtime()
    latestSocket().triggerOpen()
    realtimeClient.joinPetRoom("pet-1")

    realtimeClient.disconnectRealtime()
    expect(latestSocket().readyState).toBe(CLOSED)

    realtimeClient.connectRealtime()
    latestSocket().triggerOpen()
    expect(latestSocket().sent).toEqual([]) // pet-1 was forgotten, nothing to rejoin
  })
})
