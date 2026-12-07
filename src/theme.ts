export type Theme = "light" | "dark" | "halloween"

export const THEMES: readonly Theme[] = ["light", "dark", "halloween"]

export const THEME_STORAGE_KEY = "pp-theme"

export const isTheme = (value: unknown): value is Theme =>
  typeof value === "string" && (THEMES as readonly string[]).includes(value)

/** Halloween is a dark-based theme, so it reuses every `dark:` utility. */
export const isDarkBased = (theme: Theme) => theme !== "light"

const THEME_COLORS: Record<Theme, string> = {
  light: "#ece6db",
  dark: "#0c0a09",
  halloween: "#120a1c",
}

export const applyThemeToDocument = (doc: Document, theme: Theme) => {
  const root = doc.documentElement
  root.classList.toggle("dark", isDarkBased(theme))
  root.classList.toggle("theme-halloween", theme === "halloween")
  root.style.colorScheme = isDarkBased(theme) ? "dark" : "light"
  doc.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[theme])
}
