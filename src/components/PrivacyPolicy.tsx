import { useTranslation } from "../i18n/useTranslation"
import { translations } from "../i18n/translations"

/** The privacy policy text itself; the surrounding card is up to the caller. */
export const PrivacyPolicyContent = () => {
  const { t, language } = useTranslation()
  const { sections } = translations[language].privacy

  return (
    <div className="grid gap-4 text-xs leading-relaxed text-stone-600 dark:text-stone-300">
      <p className="font-semibold text-stone-400 dark:text-stone-400">{t("privacy.updated")}</p>
      {sections.map((section) => (
        <section key={section.title}>
          <h3 className="text-sm font-black text-stone-900 dark:text-white">{section.title}</h3>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph} className="mt-1">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
    </div>
  )
}
