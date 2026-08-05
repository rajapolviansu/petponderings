import type { Pet } from "../types"

export const mockSession = {
  user: {
    id: "user-1",
    email: "test@example.com",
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

export function createSupabaseMockModule() {
  const channel = {
    on: vi.fn().mockReturnThis(),
    subscribe: vi.fn(),
  }

  return {
    isSupabaseConfigured: true,
    supabase: {
      auth: {
        // Auth and data calls go through apiClient.ts (see apiClient.mock.ts).
        // All that remains of Supabase is image upload (getUser + storage,
        // phase 5.3) and the realtime channels (phase 5.4).
        getUser: vi.fn().mockResolvedValue({
          data: { user: mockSession.user },
          error: null,
        }),
      },
      channel: vi.fn(() => channel),
      removeChannel: vi.fn(),
      storage: {
        from: vi.fn(() => ({
          upload: vi.fn().mockResolvedValue({ data: { path: "test.jpg" }, error: null }),
          remove: vi.fn().mockResolvedValue({ data: null, error: null }),
          getPublicUrl: vi.fn(() => ({ data: { publicUrl: "https://example.com/test.jpg" } })),
          createSignedUrl: vi
            .fn()
            .mockResolvedValue({ data: { signedUrl: "https://example.com/signed.jpg" }, error: null }),
        })),
      },
    },
  }
}
