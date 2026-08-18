/**
 * Tests never need a real WebSocket (jsdom's implementation would actually try
 * to dial out and retry with backoff) — join/leave and connect/disconnect are
 * no-ops here, and onRealtimeChange keeps no listeners since nothing ever
 * calls the (also mocked) message dispatcher.
 */
export function createRealtimeClientMockModule() {
  return {
    connectRealtime: vi.fn(),
    disconnectRealtime: vi.fn(),
    joinPetRoom: vi.fn(() => vi.fn()),
    onRealtimeChange: vi.fn(() => vi.fn()),
    onRealtimeConnectionChange: vi.fn(() => vi.fn())
  }
}
