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
      // Auth, data and images all go through apiClient.ts now (see
      // apiClient.mock.ts). All that remains of Supabase is the realtime
      // channels (phase 5.4).
      channel: vi.fn(() => channel),
      removeChannel: vi.fn(),
    },
  }
}
