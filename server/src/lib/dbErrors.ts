const UNIQUE_VIOLATION = "23505"

const hasCode = (error: unknown, code: string): boolean =>
  typeof error === "object" && error !== null && "code" in error && (error as { code: unknown }).code === code

/**
 * Drizzle wraps driver errors in a DrizzleQueryError, which puts the Postgres
 * SQLSTATE on `cause` rather than the error itself. Check both so this helper
 * works with a wrapped error as well as a bare driver one.
 */
export const isUniqueViolation = (error: unknown): boolean =>
  hasCode(error, UNIQUE_VIOLATION) ||
  (typeof error === "object" && error !== null && hasCode((error as { cause?: unknown }).cause, UNIQUE_VIOLATION))
