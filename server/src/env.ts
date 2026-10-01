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
  // Directory where uploaded entry images are stored when STORAGE_PROVIDER is
  // "local" (Docker volume mount in production). Relative paths resolve
  // against the server process cwd.
  STORAGE_DIR: z.string().default("uploads"),
  // Where entry images live. "local" (default) writes to STORAGE_DIR on disk;
  // "b2" uploads to a Backblaze B2 bucket through its S3-compatible API,
  // which is required for images to survive a redeploy without a volume.
  STORAGE_PROVIDER: z.enum(["local", "b2"]).default("local"),
  // Backblaze B2 S3-compatible endpoint for your bucket's region, e.g.
  // https://s3.us-west-004.backblazeb2.com. Only required when
  // STORAGE_PROVIDER=b2.
  B2_ENDPOINT: z.string().default(""),
  // The region segment of that endpoint, e.g. "us-west-004".
  B2_REGION: z.string().default(""),
  // Name of the B2 bucket images are stored in.
  B2_BUCKET: z.string().default(""),
  // "keyID" of a B2 application key scoped to that bucket (Read and Write).
  B2_KEY_ID: z.string().default(""),
  // "applicationKey" of that same B2 application key. Shown only once when
  // the key is created - store it securely.
  B2_APPLICATION_KEY: z.string().default(""),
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
  // VAPID keypair for the poop-reminder Web Push job (see jobs/poopReminderJob.ts).
  // Generate with `npx web-push generate-vapid-keys`. Left empty, push
  // notifications are silently disabled (in-app reminders still work).
  VAPID_PUBLIC_KEY: z.string().default(""),
  VAPID_PRIVATE_KEY: z.string().default(""),
  // Contact address the push service can reach if it flags your traffic -
  // any "mailto:" address or site URL works.
  VAPID_SUBJECT: z.string().default("mailto:pets@busydays.fi"),
}).refine((value) => value.EXPOSE_PASSWORD_RESET_TOKEN || value.BREVO_API_KEY.length > 0, {
  message: "BREVO_API_KEY is required unless EXPOSE_PASSWORD_RESET_TOKEN is true",
  path: ["BREVO_API_KEY"],
}).refine(
  (value) =>
    value.STORAGE_PROVIDER !== "b2" ||
    (value.B2_ENDPOINT && value.B2_REGION && value.B2_BUCKET && value.B2_KEY_ID && value.B2_APPLICATION_KEY),
  {
    message:
      "B2_ENDPOINT, B2_REGION, B2_BUCKET, B2_KEY_ID and B2_APPLICATION_KEY are all required when STORAGE_PROVIDER=b2",
    path: ["STORAGE_PROVIDER"],
  }
).refine((value) => Boolean(value.VAPID_PUBLIC_KEY) === Boolean(value.VAPID_PRIVATE_KEY), {
  message: "VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY must be set together",
  path: ["VAPID_PRIVATE_KEY"],
})

export const env = envSchema.parse(process.env)
