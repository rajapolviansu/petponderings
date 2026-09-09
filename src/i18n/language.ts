import { Language, LOCALE_BY_LANGUAGE, translations } from "./translations"

const LANGUAGE_STORAGE_KEY = "pp-language"

type Listener = () => void

const listeners = new Set<Listener>()

/**
 * Defaults to Finnish rather than sniffing navigator.language: this is a
 * Finnish-first product with an explicit FI/EN switcher on the login page,
 * and browser-locale detection would flip the default language for anyone
 * whose OS/browser is set to English (test environments included) even
 * though they never asked for it.
 */
const detectInitialLanguage = (): Language => {
  if (typeof window === "undefined") return "fi"

  const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
  return saved === "en" ? "en" : "fi"
}

let currentLanguage: Language = detectInitialLanguage()

if (typeof document !== "undefined") {
  document.documentElement.lang = currentLanguage
}

export const getLanguage = (): Language => currentLanguage

export const setLanguage = (language: Language) => {
  if (language === currentLanguage) return
  currentLanguage = language

  if (typeof window !== "undefined") {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = language
  }

  listeners.forEach((listener) => listener())
}

export const subscribeLanguage = (listener: Listener) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const getLocale = (): string => LOCALE_BY_LANGUAGE[currentLanguage]

const getByPath = (tree: unknown, path: string[]): unknown =>
  path.reduce<unknown>((node, segment) => (node && typeof node === "object" ? (node as Record<string, unknown>)[segment] : undefined), tree)

/**
 * Plain-TS translation lookup (no React) so non-component modules like
 * apiClient.ts can translate error messages too. `key` is a dot path into
 * the translations tree, e.g. "login.loginFailed".
 */
export const t = (key: string, vars?: Record<string, string | number>): string => {
  const path = key.split(".")
  const template = getByPath(translations[currentLanguage], path)
  const value = typeof template === "string" ? template : (getByPath(translations.fi, path) as string | undefined) ?? key

  if (!vars) return value
  return Object.entries(vars).reduce((result, [name, replacement]) => result.split(`{{${name}}}`).join(String(replacement)), value)
}
