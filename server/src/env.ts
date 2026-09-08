import "dotenv/config"
import { z } from "zod"

export const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
  PORT: z.coerce.number().int().positive().default(3001),
  COOKIE_SECURE: z
    .string()
    .default("false")
    .transform((value) => value === "true"),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  // Directory where uploaded entry images are stored (Docker volume mount in
  // production). Relative paths resolve against the server process cwd.
  STORAGE_DIR: z.string().default("uploads"),
  // Dev/test-only escape hatch: returns the raw password-reset token in the
  // /auth/reset-password response body instead of delivering it by email.
  // Never enable this in production - it lets anyone who can call the
  // endpoint complete a reset for any registered email.
  EXPOSE_PASSWORD_RESET_TOKEN: z
    .string()
    .default("false")
    .transform((value) => value === "true"),
  // Brevo API key used to deliver password-reset emails. Only required when
  // EXPOSE_PASSWORD_RESET_TOKEN is false, i.e. outside local dev/tests.
  BREVO_API_KEY: z.string().default(""),
  // "From" address for outgoing emails, either a bare address or the RFC 5322
  // "Name <address>" form. Must be a verified sender/domain in the Brevo
  // account.
  EMAIL_FROM: z
    .string()
    .default("Pet Ponderings <pets@busydays.fi>")
    .refine((value) => value.includes("@"), "EMAIL_FROM must contain an email address"),
}).refine((value) => value.EXPOSE_PASSWORD_RESET_TOKEN || value.BREVO_API_KEY.length > 0, {
  message: "BREVO_API_KEY is required unless EXPOSE_PASSWORD_RESET_TOKEN is true",
  path: ["BREVO_API_KEY"],
})

export const env = envSchema.parse(process.env)
