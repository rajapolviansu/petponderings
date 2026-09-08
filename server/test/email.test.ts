import { beforeEach, describe, expect, it, vi } from "vitest"

const send = vi.fn()

vi.mock("resend", () => ({
  Resend: vi.fn().mockImplementation(() => ({ emails: { send } })),
}))

const { sendPasswordResetEmail } = await import("../src/lib/email.js")

describe("sendPasswordResetEmail", () => {
  beforeEach(() => {
    send.mockReset()
  })

  it("sends the reset link to the given address", async () => {
    send.mockResolvedValue({ data: { id: "email_123" }, error: null })

    await sendPasswordResetEmail("user@example.com", "http://localhost:5173/?reset_token=abc123")

    expect(send).toHaveBeenCalledTimes(1)
    const [payload] = send.mock.calls[0]
    expect(payload.to).toBe("user@example.com")
    expect(payload.html).toContain("http://localhost:5173/?reset_token=abc123")
  })

  it("throws when the provider reports an error", async () => {
    send.mockResolvedValue({ data: null, error: { message: "invalid API key" } })

    await expect(sendPasswordResetEmail("user@example.com", "http://localhost:5173/?reset_token=abc123")).rejects.toThrow(
      "invalid API key"
    )
  })
})
