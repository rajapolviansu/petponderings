type MockChangeMessage = { type: "change"; table: string; petId: string }
type MockChangeListener = (message: MockChangeMessage) => void

/**
 * Tests never need a real WebSocket (jsdom's implementation would actually try
 * to dial out and retry with backoff) — join/leave and connect/disconnect are
 * no-ops here. onRealtimeChange does keep listeners (unlike the other no-ops)
 * so a test can use the returned __emitChange to simulate a server broadcast
 * arriving mid-test, e.g. to exercise the outbox-flush/realtime race.
 */
export function createRealtimeClientMockModule() {
  const changeListeners = new Set<MockChangeListener>()

  return {
    connectRealtime: vi.fn(),
    disconnectRealtime: vi.fn(),
    joinPetRoom: vi.fn(() => vi.fn()),
    onRealtimeChange: vi.fn((listener: MockChangeListener) => {
      changeListeners.add(listener)
      return () => changeListeners.delete(listener)
    }),
    onRealtimeConnectionChange: vi.fn(() => vi.fn()),
    __emitChange: (message: Omit<MockChangeMessage, "type">) => {
      changeListeners.forEach((listener) => listener({ type: "change", ...message }))
    }
  }
}
