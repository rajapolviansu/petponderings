import { useTranslation } from "../i18n/useTranslation"
import { translations } from "../i18n/translations"

const URL_PATTERN = /(https?:\/\/\S+)/g

/** Turns bare URLs in a policy paragraph into links; the rest stays plain text. */
const renderParagraph = (paragraph: string) =>
  paragraph.split(URL_PATTERN).map((part, index) =>
    index % 2 === 1 ? (
      <a
        key={index}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all font-semibold text-orange-600 underline dark:text-orange-400"
      >
        {part}
      </a>
    ) : (
      part
    )
  )

/** The privacy policy text itself; the surrounding card or dialog is up to the caller. */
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
              {renderParagraph(paragraph)}
            </p>
          ))}
        </section>
      ))}
    </div>
  )
}

interface PrivacyPolicyDialogProps {
  onClose: () => void
}

export const PrivacyPolicyDialog = ({ onClose }: PrivacyPolicyDialogProps) => {
  const { t } = useTranslation()

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-stone-950/55 p-4"
      onClick={onClose}
      role="presentation"
    >
      <section
        className="max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-[2rem] border border-white bg-white p-6 shadow-2xl shadow-stone-900/35 dark:border-stone-700 dark:bg-stone-900"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={t("privacy.heading")}
      >
        <h2 className="mb-3 text-lg font-black tracking-tight text-stone-900 dark:text-white">{t("privacy.heading")}</h2>
        <PrivacyPolicyContent />
        <button
          type="button"
          onClick={onClose}
          className="mt-5 rounded-xl bg-stone-100 px-4 py-2 text-xs font-black uppercase tracking-wider text-stone-700 transition hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-100 dark:hover:bg-stone-700"
        >
          {t("privacy.closePolicy")}
        </button>
      </section>
    </div>
  )
}
