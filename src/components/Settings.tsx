import { FormEvent, useState } from "react"
import { UserSettingsPayload } from "../apiClient"
import { useTranslation } from "../i18n/useTranslation"
import { useTimeFormat } from "../i18n/useTimeFormat"
import { usePushNotifications } from "../hooks/usePushNotifications"
import type { Language } from "../i18n/translations"

interface SettingsProps {
  nickname: string | null
  onSave: (settings: UserSettingsPayload) => Promise<string | null>
}

const Settings = ({ nickname, onSave }: SettingsProps) => {
  const { t, language } = useTranslation()
  const { timeFormat } = useTimeFormat()
  const { availability, isSubscribed, isBusy, error: pushError, enable, disable } = usePushNotifications()
  const [nicknameInput, setNicknameInput] = useState(nickname ?? "")
  const [selectedLanguage, setSelectedLanguage] = useState<Language>(language)
  const [selectedTimeFormat, setSelectedTimeFormat] = useState(timeFormat)
  const [isSaving, setIsSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setIsSaving(true)
    setNotice(null)
    setError(null)

    const saveError = await onSave({
      nickname: nicknameInput.trim() || null,
      language: selectedLanguage,
      timeFormat: selectedTimeFormat
    })

    setIsSaving(false)
    if (saveError) {
      setError(saveError)
    } else {
      setNotice(t("settings.saveSuccess"))
    }
  }

  return (
    <section className="no-print min-h-dvh rounded-none border-0 bg-white p-5 pt-16 shadow-none sm:min-h-0 sm:rounded-[2rem] sm:border sm:border-stone-200 sm:p-6 sm:shadow-sm dark:bg-stone-900 dark:sm:border-stone-700">
      <div className="mb-4">
        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-stone-400 dark:text-stone-400">
          {t("settings.subheading")}
        </p>
        <h2 className="mt-1 text-xl font-black tracking-tight text-stone-900 dark:text-white">
          {t("settings.heading")}
        </h2>
        <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t("settings.intro")}</p>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-4 rounded-[1.5rem] bg-stone-50 p-4 dark:bg-stone-800/80">
        <label className="text-xs font-semibold text-stone-500 dark:text-stone-300">
          {t("settings.nicknameLabel")}
          <input
            type="text"
            value={nicknameInput}
            onChange={(event) => setNicknameInput(event.target.value)}
            placeholder={t("settings.nicknamePlaceholder")}
            maxLength={50}
            className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none ring-orange-200 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
          />
        </label>

        <div>
          <p className="text-xs font-semibold text-stone-500 dark:text-stone-300">{t("settings.languageLabel")}</p>
          <div
            className="mt-1 flex w-fit items-center gap-0.5 rounded-2xl border border-stone-200 bg-white p-1 shadow-sm dark:border-stone-700 dark:bg-stone-900"
            role="group"
            aria-label={t("settings.languageLabel")}
          >
            <button
              type="button"
              onClick={() => setSelectedLanguage("fi")}
              aria-pressed={selectedLanguage === "fi"}
              className={`rounded-xl px-3 py-1.5 text-[10px] font-bold transition-all ${
                selectedLanguage === "fi" ? "bg-stone-900 text-white dark:bg-orange-600" : "text-stone-400 dark:text-stone-400"
              }`}
            >
              FI
            </button>
            <button
              type="button"
              onClick={() => setSelectedLanguage("en")}
              aria-pressed={selectedLanguage === "en"}
              className={`rounded-xl px-3 py-1.5 text-[10px] font-bold transition-all ${
                selectedLanguage === "en" ? "bg-stone-900 text-white dark:bg-orange-600" : "text-stone-400 dark:text-stone-400"
              }`}
            >
              EN
            </button>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-stone-500 dark:text-stone-300">{t("settings.timeFormatLabel")}</p>
          <div
            className="mt-1 flex w-fit items-center gap-0.5 rounded-2xl border border-stone-200 bg-white p-1 shadow-sm dark:border-stone-700 dark:bg-stone-900"
            role="group"
            aria-label={t("settings.timeFormatLabel")}
          >
            <button
              type="button"
              onClick={() => setSelectedTimeFormat("24h")}
              aria-pressed={selectedTimeFormat === "24h"}
              className={`rounded-xl px-3 py-1.5 text-[10px] font-bold transition-all ${
                selectedTimeFormat === "24h" ? "bg-stone-900 text-white dark:bg-orange-600" : "text-stone-400 dark:text-stone-400"
              }`}
            >
              {t("settings.timeFormat24h")}
            </button>
            <button
              type="button"
              onClick={() => setSelectedTimeFormat("12h")}
              aria-pressed={selectedTimeFormat === "12h"}
              className={`rounded-xl px-3 py-1.5 text-[10px] font-bold transition-all ${
                selectedTimeFormat === "12h" ? "bg-stone-900 text-white dark:bg-orange-600" : "text-stone-400 dark:text-stone-400"
              }`}
            >
              {t("settings.timeFormat12h")}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="w-fit rounded-xl bg-orange-600 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-orange-300"
        >
          {isSaving ? t("common.saving") : t("settings.save")}
        </button>
      </form>

      {(availability === "default" || availability === "denied" || availability === "granted") && (
        <div className="mt-4 rounded-[1.5rem] bg-stone-50 p-4 dark:bg-stone-800/80">
          <p className="text-xs font-semibold text-stone-500 dark:text-stone-300">
            {t("settings.notificationsLabel")}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t("settings.notificationsIntro")}</p>

          {isSubscribed ? (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {t("settings.notificationsEnabled")}
              </span>
              <button
                type="button"
                onClick={() => void disable()}
                disabled={isBusy}
                className="rounded-full bg-white/70 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-stone-500 transition-all hover:bg-white disabled:cursor-not-allowed disabled:opacity-60 dark:bg-stone-900/40 dark:text-stone-300 dark:hover:bg-stone-900/70"
              >
                {t("settings.disableNotifications")}
              </button>
            </div>
          ) : availability === "denied" ? (
            <p className="mt-2 text-xs font-semibold text-rose-500">{t("settings.notificationsDenied")}</p>
          ) : (
            <button
              type="button"
              onClick={() => void enable()}
              disabled={isBusy}
              className="mt-2 w-fit rounded-full bg-orange-600 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-orange-300"
            >
              {t("settings.enableNotifications")}
            </button>
          )}

          {pushError && <p className="mt-2 text-xs font-semibold text-red-500">{t("settings.notificationsError")}</p>}
        </div>
      )}

      {error && <p className="mt-3 text-xs font-semibold text-red-500">{error}</p>}
      {notice && <p className="mt-3 text-xs font-semibold text-emerald-600 dark:text-emerald-400">{notice}</p>}
    </section>
  )
}

export default Settings
