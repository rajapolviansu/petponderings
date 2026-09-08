import { describe, expect, it } from "vitest"
import { envSchema } from "../src/env.js"

const baseEnv = {
  DATABASE_URL: "postgres://user:pass@localhost:5432/db",
  JWT_SECRET: "a-secret-that-is-long-enough",
}

describe("envSchema", () => {
  it("rejects a missing BREVO_API_KEY when EXPOSE_PASSWORD_RESET_TOKEN is false", () => {
    const result = envSchema.safeParse({ ...baseEnv, EXPOSE_PASSWORD_RESET_TOKEN: "false" })
    expect(result.success).toBe(false)
  })

  it("accepts a missing BREVO_API_KEY when EXPOSE_PASSWORD_RESET_TOKEN is true", () => {
    const result = envSchema.safeParse({ ...baseEnv, EXPOSE_PASSWORD_RESET_TOKEN: "true" })
    expect(result.success).toBe(true)
  })

  it("accepts a configured BREVO_API_KEY when EXPOSE_PASSWORD_RESET_TOKEN is false", () => {
    const result = envSchema.safeParse({
      ...baseEnv,
      EXPOSE_PASSWORD_RESET_TOKEN: "false",
      BREVO_API_KEY: "xkeysib-test-key",
    })
    expect(result.success).toBe(true)
  })

  it("rejects an EMAIL_FROM without an email address", () => {
    const result = envSchema.safeParse({
      ...baseEnv,
      EXPOSE_PASSWORD_RESET_TOKEN: "true",
      EMAIL_FROM: "not-an-email",
    })
    expect(result.success).toBe(false)
  })
})
