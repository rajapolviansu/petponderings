import { mockSession } from "./createSupabaseMock"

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
    authApi: {
      getSession: vi.fn().mockResolvedValue({ user: mockSession.user }),
      login: vi.fn().mockResolvedValue({ user: mockSession.user }),
      register: vi.fn().mockResolvedValue({ user: mockSession.user }),
      logout: vi.fn().mockResolvedValue({ ok: true }),
      requestPasswordReset: vi.fn().mockResolvedValue({ ok: true }),
      confirmPasswordReset: vi.fn().mockResolvedValue({ ok: true }),
    },
  }
}
