import { beforeEach, describe, expect, it, vi } from "vitest"

const sendTransacEmail = vi.fn()

vi.mock("@getbrevo/brevo", () => ({
  BrevoClient: class {
    transactionalEmails = { sendTransacEmail }
  },
}))

const { sendPasswordResetEmail, sendWelcomeEmail } = await import("../src/lib/email.js")

describe("sendPasswordResetEmail", () => {
  beforeEach(() => {
    sendTransacEmail.mockReset()
  })

  it("sends the reset link to the given address", async () => {
    sendTransacEmail.mockResolvedValue({ messageId: "email_123" })

    await sendPasswordResetEmail("user@example.com", "http://localhost:5173/?reset_token=abc123")

    expect(sendTransacEmail).toHaveBeenCalledTimes(1)
    const [payload] = sendTransacEmail.mock.calls[0]
    expect(payload.to).toEqual([{ email: "user@example.com" }])
    expect(payload.htmlContent).toContain("http://localhost:5173/?reset_token=abc123")
  })

  it("propagates an error thrown by the provider", async () => {
    sendTransacEmail.mockRejectedValue(new Error("invalid API key"))

    await expect(sendPasswordResetEmail("user@example.com", "http://localhost:5173/?reset_token=abc123")).rejects.toThrow(
      "invalid API key"
    )
  })

  it("splits a \"Name <address>\" EMAIL_FROM into Brevo's sender shape", async () => {
    sendTransacEmail.mockResolvedValue({ messageId: "email_123" })

    await sendPasswordResetEmail("user@example.com", "http://localhost:5173/?reset_token=abc123")

    const [payload] = sendTransacEmail.mock.calls[0]
    expect(payload.sender).toEqual({ name: "Pet Ponderings", email: "pets@busydays.fi" })
  })
})

describe("sendWelcomeEmail", () => {
  beforeEach(() => {
    sendTransacEmail.mockReset()
  })

  it("welcomes the user and mentions the support address", async () => {
    sendTransacEmail.mockResolvedValue({ messageId: "email_123" })

    await sendWelcomeEmail("user@example.com")

    const [payload] = sendTransacEmail.mock.calls[0]
    expect(payload.to).toEqual([{ email: "user@example.com" }])
    expect(payload.subject).toContain("Tervetuloa")
    expect(payload.htmlContent).toContain("pets@busydays.fi")
  })

  it("sends the English version when the language is en", async () => {
    sendTransacEmail.mockResolvedValue({ messageId: "email_123" })

    await sendWelcomeEmail("user@example.com", "en")

    const [payload] = sendTransacEmail.mock.calls[0]
    expect(payload.subject).toBe("Welcome to Pet Ponderings!")
    expect(payload.htmlContent).toContain("pets@busydays.fi")
  })
})
