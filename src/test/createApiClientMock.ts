import type { DiaryEntry, Pet } from "../types"

export const mockSession = {
  user: {
    id: "user-1",
    email: "test@example.com",
    nickname: null as string | null,
    language: "fi" as const,
    timeFormat: "24h" as const,
  },
  access_token: "test-token",
}

export const mockPet: Pet = {
  id: "pet-1",
  name: "Testipetteri",
  species: "lizard",
  created_by: "user-1",
  created_at: "2024-01-01T00:00:00.000Z",
  updated_at: "2024-01-01T00:00:00.000Z",
}

class MockApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = "ApiError"
    this.status = status
  }
}

export function createApiClientMockModule() {
  return {
    isApiConfigured: true,
    ApiError: MockApiError,
    setUnauthorizedHandler: vi.fn(),
    describeApiError: (error: unknown, fallback = "Tuntematon virhe.") => (error as Error)?.message || fallback,
    authApi: {
      getSession: vi.fn().mockResolvedValue({ user: mockSession.user }),
      login: vi.fn().mockResolvedValue({ user: mockSession.user }),
      register: vi.fn().mockResolvedValue({ user: mockSession.user }),
      logout: vi.fn().mockResolvedValue({ ok: true }),
      deleteAccount: vi.fn().mockResolvedValue({ ok: true }),
      requestPasswordReset: vi.fn().mockResolvedValue({ ok: true }),
      confirmPasswordReset: vi.fn().mockResolvedValue({ ok: true }),
      updateSettings: vi.fn((settings: Partial<typeof mockSession.user>) =>
        Promise.resolve({ user: { ...mockSession.user, ...settings } })
      ),
    },
    petsApi: {
      list: vi.fn().mockResolvedValue([mockPet]),
      create: vi.fn().mockResolvedValue(mockPet),
      update: vi.fn((petId: string, updates: Partial<Pet>) =>
        Promise.resolve({ ...mockPet, id: petId, ...updates })
      ),
      uploadPhoto: vi.fn((petId: string) =>
        Promise.resolve({ ...mockPet, id: petId, photo_url: "http://localhost:3001/storage/image?path=x" })
      ),
      removePhoto: vi.fn((petId: string) => Promise.resolve({ ...mockPet, id: petId, photo_url: null })),
      remove: vi.fn().mockResolvedValue({ ok: true }),
    },
    entriesApi: {
      list: vi.fn().mockResolvedValue([]),
      // The server returns the stored row — echo the input back so the
      // client-generated id stays the same as it does in production.
      create: vi.fn((petId: string, entry: DiaryEntry) =>
        Promise.resolve({ ...entry, pet_id: petId, user_id: mockSession.user.id })
      ),
      update: vi.fn((petId: string, entryId: string, entry: Partial<DiaryEntry>) =>
        Promise.resolve({ ...entry, id: entryId, pet_id: petId, user_id: mockSession.user.id })
      ),
      remove: vi.fn().mockResolvedValue({ ok: true }),
    },
    imagesApi: {
      upload: vi.fn().mockResolvedValue({ path: "pet-1/entry-1/test.jpg", url: "/storage/image?path=test" }),
      getSignedUrl: vi.fn().mockResolvedValue("/storage/image?path=test"),
      remove: vi.fn().mockResolvedValue({ entry: null }),
    },
    apiUrl: (path: string) => `http://localhost:3001${path}`,
    apiWsUrl: (path: string) => `ws://localhost:3001${path}`,
    foodGuideApi: {
      get: vi.fn().mockResolvedValue(null),
      save: vi.fn((petId: string, content: string, foodLists: unknown) =>
        Promise.resolve({
          petId,
          userId: mockSession.user.id,
          content,
          foodLists,
          updatedAt: "2024-01-01T00:00:00.000Z",
        })
      ),
    },
    pushApi: {
      // null (server has no VAPID key configured) keeps usePushNotifications
      // inert by default in tests that don't care about it - individual
      // tests override this to exercise the enable/disable flow.
      getPublicKey: vi.fn().mockResolvedValue({ publicKey: null }),
      subscribe: vi.fn().mockResolvedValue({ ok: true }),
      unsubscribe: vi.fn().mockResolvedValue({ ok: true }),
    },
  }
}
