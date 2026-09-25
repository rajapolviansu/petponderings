import os from "node:os"
import path from "node:path"
import { defineConfig } from "vitest/config"

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:5432/pet_ponderings_test"

export default defineConfig({
  test: {
    environment: "node",
    globalSetup: ["./test/setup/globalSetup.ts"],
    setupFiles: ["./test/setup/resetDb.ts"],
    // A single shared Postgres database backs the whole suite; running test
    // files in parallel workers would race on truncation between files.
    fileParallelism: false,
    env: {
      DATABASE_URL: TEST_DATABASE_URL,
      JWT_SECRET: "test-jwt-secret-please-ignore-0000000000",
      COOKIE_SECURE: "false",
      CORS_ORIGIN: "http://localhost:5173",
      // Lets tests read the raw password-reset token back from the response
      // instead of an email inbox. Never set this outside dev/test.
      EXPOSE_PASSWORD_RESET_TOKEN: "true",
      STORAGE_DIR: path.join(os.tmpdir(), "pet-ponderings-test-storage"),
      // Fake VAPID keypair so the poop-reminder push job runs in tests
      // instead of silently skipping (see lib/webPush.ts isPushConfigured).
      // web-push is mocked in test/poopReminderJob.test.ts, so no real push
      // service ever sees these.
      VAPID_PUBLIC_KEY: "BOuHd4H4ut_JtJrbA61sqMqAQA2RtfhG1ACiaBEA_n9U4oxWSfwoUjK6CEaq8sZkzfWfiCmf8482h_iMNNFbZ_g",
      VAPID_PRIVATE_KEY: "TeoMZWlVw_pBNQuj8AU9vIfCXvkzSgDDa6jZAlk5IO8",
    },
  },
})
