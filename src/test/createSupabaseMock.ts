import { vi } from "vitest"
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
  created_by: "user-1",
  created_at: "2024-01-01T00:00:00.000Z",
  updated_at: "2024-01-01T00:00:00.000Z",
}

type QueryResponse<T> = { data: T; error: null }

function createQueryBuilder<T>(data: T) {
  const response: QueryResponse<T> = { data, error: null }
  const builder = {
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    upsert: vi.fn(),
    maybeSingle: vi.fn(),
    single: vi.fn(),
  }

  builder.select.mockReturnValue(builder)
  builder.eq.mockReturnValue(builder)
  builder.update.mockReturnValue(builder)
  builder.order.mockResolvedValue(response)
  builder.insert.mockResolvedValue(response)
  builder.delete.mockResolvedValue(response)
  builder.upsert.mockResolvedValue(response)
  builder.maybeSingle.mockResolvedValue(response)
  builder.single.mockResolvedValue(response)

  return builder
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
        getSession: vi.fn().mockResolvedValue({
          data: { session: mockSession },
          error: null,
        }),
        getUser: vi.fn().mockResolvedValue({
          data: { user: mockSession.user },
          error: null,
        }),
        onAuthStateChange: vi.fn().mockReturnValue({
          data: { subscription: { unsubscribe: vi.fn() } },
        }),
        signInWithOtp: vi.fn().mockResolvedValue({ data: {}, error: null }),
        signInWithPassword: vi.fn().mockResolvedValue({ data: {}, error: null }),
        resetPasswordForEmail: vi.fn().mockResolvedValue({ data: {}, error: null }),
        updateUser: vi.fn().mockResolvedValue({ data: {}, error: null }),
        signOut: vi.fn().mockResolvedValue({ error: null }),
      },
      from: vi.fn((table: string) => {
        if (table === "pets") return createQueryBuilder([mockPet])
        if (table === "food_guide") return createQueryBuilder(null)
        return createQueryBuilder([])
      }),
      rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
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
