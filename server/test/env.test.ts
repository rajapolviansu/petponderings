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

  it("accepts STORAGE_PROVIDER=local without any B2_* vars", () => {
    const result = envSchema.safeParse({
      ...baseEnv,
      EXPOSE_PASSWORD_RESET_TOKEN: "true",
      STORAGE_PROVIDER: "local",
    })
    expect(result.success).toBe(true)
  })

  it("rejects STORAGE_PROVIDER=b2 without the B2_* vars", () => {
    const result = envSchema.safeParse({
      ...baseEnv,
      EXPOSE_PASSWORD_RESET_TOKEN: "true",
      STORAGE_PROVIDER: "b2",
    })
    expect(result.success).toBe(false)
  })

  it("rejects STORAGE_PROVIDER=b2 when only some B2_* vars are set", () => {
    const result = envSchema.safeParse({
      ...baseEnv,
      EXPOSE_PASSWORD_RESET_TOKEN: "true",
      STORAGE_PROVIDER: "b2",
      B2_ENDPOINT: "https://s3.us-west-004.backblazeb2.com",
      B2_REGION: "us-west-004",
    })
    expect(result.success).toBe(false)
  })

  it("accepts STORAGE_PROVIDER=b2 with all B2_* vars set", () => {
    const result = envSchema.safeParse({
      ...baseEnv,
      EXPOSE_PASSWORD_RESET_TOKEN: "true",
      STORAGE_PROVIDER: "b2",
      B2_ENDPOINT: "https://s3.us-west-004.backblazeb2.com",
      B2_REGION: "us-west-004",
      B2_BUCKET: "pet-ponderings-images",
      B2_KEY_ID: "0001example",
      B2_APPLICATION_KEY: "K001example",
    })
    expect(result.success).toBe(true)
  })
})
