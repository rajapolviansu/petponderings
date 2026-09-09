import { useEffect, useState } from "react"
import { getLanguage, getLocale, setLanguage, subscribeLanguage, t } from "./language"
import type { Language } from "./translations"

export function useTranslation() {
  const [language, setLanguageState] = useState<Language>(() => getLanguage())

  useEffect(() => subscribeLanguage(() => setLanguageState(getLanguage())), [])

  return { t, language, locale: getLocale(), setLanguage }
}
