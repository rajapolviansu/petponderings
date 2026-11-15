import { useEffect, useState } from 'react'
import { ApiError, ApiUser, authApi, isApiConfigured } from '../apiClient'
import { useTranslation } from '../i18n/useTranslation'
import { PawIcon } from './PawIcon'
import { PrivacyPolicyDialog } from './PrivacyPolicy'
import { Theme, isDarkBased } from "../theme"

type LoginView = "login" | "register" | "forgot" | "reset"

const MIN_PASSWORD_LENGTH = 8

interface LoginProps {
  theme: Theme
  onToggleTheme: () => void
  resetToken?: string | null
  onPasswordResetComplete?: () => void
  onAuthenticated: (user: ApiUser) => void
}

export default function Login({
  theme,
  onToggleTheme,
  resetToken = null,
  onPasswordResetComplete,
  onAuthenticated,
}: LoginProps) {
  const { t, language, setLanguage } = useTranslation()
  const [view, setView] = useState<LoginView>(resetToken ? "reset" : "login")
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false)

  useEffect(() => {
    setView(resetToken ? "reset" : "login")
  }, [resetToken])

  const resetFeedback = () => {
    setNotice(null)
    setError(null)
  }

  const describeError = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isApiConfigured) return

    setLoading(true)
    resetFeedback()
    try {
      const { user } = await authApi.login(email, password)
      onAuthenticated(user)
    } catch (err) {
      setError(describeError(err, t("login.loginFailed")))
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isApiConfigured) return

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(t("login.passwordTooShort", { count: MIN_PASSWORD_LENGTH }))
      return
    }

    if (password !== registerConfirmPassword) {
      setError(t("login.passwordsDoNotMatch"))
      return
    }

    setLoading(true)
    resetFeedback()
    try {
      const { user } = await authApi.register(email, password, language)
      onAuthenticated(user)
    } catch (err) {
      setError(describeError(err, t("login.registrationFailed")))
    } finally {
      setLoading(false)
    }
  }

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isApiConfigured) return

    setLoading(true)
    resetFeedback()
    try {
      await authApi.requestPasswordReset(email)
      setNotice(t("login.resetLinkSent"))
    } catch (err) {
      setError(describeError(err, t("login.resetLinkFailed")))
    } finally {
      setLoading(false)
    }
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isApiConfigured) return

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(t("login.passwordTooShort", { count: MIN_PASSWORD_LENGTH }))
      return
    }

    if (newPassword !== confirmPassword) {
      setError(t("login.passwordsDoNotMatch"))
      return
    }

    if (!resetToken) {
      setError(t("login.resetLinkInvalid"))
      return
    }

    setLoading(true)
    resetFeedback()
    try {
      await authApi.confirmPasswordReset(resetToken, newPassword)
      setNotice(t("login.passwordChanged"))
      setNewPassword("")
      setConfirmPassword("")
      onPasswordResetComplete?.()
    } catch (err) {
      setError(describeError(err, t("login.passwordChangeFailed")))
    } finally {
      setLoading(false)
    }
  }

  const switchToLogin = () => {
    resetFeedback()
    setView("login")
    onPasswordResetComplete?.()
  }

  const switchToForgot = () => {
    resetFeedback()
    setView("forgot")
  }

  const switchToRegister = () => {
    resetFeedback()
    setPassword('')
    setRegisterConfirmPassword('')
    setView("register")
  }

  return (
    <div className="relative flex min-h-dvh flex-col bg-agama-bg p-6 transition-colors dark:bg-stone-950">
      {/* Koristeelementti taustalla */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[-10%] left-[-10%] h-64 w-64 rounded-full bg-orange-100 opacity-60 blur-3xl animate-pulse dark:bg-orange-900/30"
      ></div>

      <div className="z-20 flex w-full max-w-sm mx-auto mb-6 items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggleTheme}
          className="text-[10px] bg-surface/60 backdrop-blur-md text-stone-500 px-4 py-2 rounded-2xl font-bold border border-stone-100 shadow-sm active:scale-95 transition-all dark:bg-stone-800/80 dark:border-stone-700 dark:text-stone-200"
          aria-label={isDarkBased(theme) ? t("common.themeAriaToLight") : t("common.themeAriaToDark")}
        >
          {isDarkBased(theme) ? t("common.themeToLight") : t("common.themeToDark")}
        </button>

        <div
          className="flex items-center gap-0.5 rounded-2xl border border-stone-100 bg-surface/60 p-1 shadow-sm backdrop-blur-md dark:border-stone-700 dark:bg-stone-800/80"
          role="group"
          aria-label="Language"
        >
          <button
            type="button"
            onClick={() => setLanguage("fi")}
            aria-pressed={language === "fi"}
            aria-label={t("login.languageAriaToFinnish")}
            className={`rounded-xl px-3 py-1.5 text-[10px] font-bold transition-all ${
              language === "fi"
                ? "bg-stone-900 text-white dark:bg-orange-600"
                : "text-stone-600 dark:text-stone-400"
            }`}
          >
            FI
          </button>
          <button
            type="button"
            onClick={() => setLanguage("en")}
            aria-pressed={language === "en"}
            aria-label={t("login.languageAriaToEnglish")}
            className={`rounded-xl px-3 py-1.5 text-[10px] font-bold transition-all ${
              language === "en"
                ? "bg-stone-900 text-white dark:bg-orange-600"
                : "text-stone-600 dark:text-stone-400"
            }`}
          >
            EN
          </button>
        </div>
      </div>

      <div className="flex flex-1 w-full max-w-sm mx-auto flex-col justify-center relative">
        <div className="rounded-[3rem] border border-surface bg-surface/80 p-10 shadow-2xl shadow-stone-200 backdrop-blur-xl dark:border-stone-700 dark:bg-stone-900/85 dark:shadow-stone-950/60">

          <header className="flex flex-col items-center mb-10">
            <div className="w-20 h-20 bg-gradient-to-br from-orange-400 to-orange-600 rounded-[2.5rem] flex items-center justify-center mb-4 transform -rotate-6">
              <PawIcon className="w-9 h-9 text-white" />
            </div>
            <h1 className="text-3xl font-semibold text-stone-900 dark:text-white">Pet Ponderings</h1>
            <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-stone-600 dark:text-stone-300">{t("login.tagline")}</p>
          </header>

          {!isApiConfigured && (
            <div
              role="alert"
              className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-[11px] font-bold leading-snug text-amber-900"
            >
              {t("login.apiNotConfiguredLine1")} <code className="rounded bg-surface/80 px-1">.env</code>{' '}
              {t("login.apiNotConfiguredLine2")} <code className="rounded bg-surface/80 px-1">VITE_API_URL</code>,{' '}
              {t("login.apiNotConfiguredLine3")} <code className="rounded bg-surface/80 px-1">npm run dev</code>{' '}
              {t("login.apiNotConfiguredLine4")}
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-[11px] font-bold leading-snug text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              {notice}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-center text-[11px] font-bold leading-snug text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
            >
              {error}
            </div>
          )}

          {view === "login" && (
            <form onSubmit={handleLogin} className="space-y-6">
              <div className="space-y-1">
                <label className="block text-[10px] font-extrabold text-stone-600 dark:text-stone-400 uppercase ml-4">{t("login.emailLabel")}</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t("login.emailPlaceholder")}
                  className="w-full rounded-3xl border-none bg-stone-50 p-4 text-stone-800 outline-none transition-all placeholder:text-stone-500 focus:ring-2 focus:ring-orange-500 dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
                  required
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between pr-4">
                  <label className="block text-[10px] font-extrabold text-stone-600 dark:text-stone-400 uppercase ml-4">{t("login.passwordLabel")}</label>
                  <button
                    type="button"
                    onClick={switchToForgot}
                    disabled={!isApiConfigured}
                    className="text-[10px] font-bold text-orange-700 transition hover:text-orange-900 disabled:cursor-not-allowed disabled:opacity-50 dark:text-orange-400 dark:hover:text-orange-300"
                  >
                    {t("login.forgotPassword")}
                  </button>
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-3xl border-none bg-stone-50 p-4 text-stone-800 outline-none transition-all placeholder:text-stone-500 focus:ring-2 focus:ring-orange-500 dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
                  required
                />
              </div>

              <button
                disabled={loading || !isApiConfigured}
                className="mt-4 w-full rounded-3xl bg-stone-900 py-4 font-extrabold text-white shadow-xl shadow-stone-200 transition-all hover:bg-orange-600 active:scale-[0.98] disabled:opacity-50 dark:shadow-stone-950/60"
              >
                {loading ? t("login.loadingButton") : t("login.loginButton")}
              </button>

              <button
                type="button"
                onClick={switchToRegister}
                disabled={!isApiConfigured}
                className="w-full text-center text-[10px] font-bold uppercase tracking-wider text-stone-600 transition hover:text-stone-900 disabled:cursor-not-allowed disabled:opacity-50 dark:text-stone-500 dark:hover:text-stone-300"
              >
                {t("login.noAccount")}
              </button>
            </form>
          )}

          {view === "register" && (
            <form onSubmit={handleRegister} className="space-y-6">
              <div className="space-y-1">
                <label className="block text-[10px] font-extrabold text-stone-600 dark:text-stone-400 uppercase ml-4">{t("login.emailLabel")}</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t("login.emailPlaceholder")}
                  className="w-full rounded-3xl border-none bg-stone-50 p-4 text-stone-800 outline-none transition-all placeholder:text-stone-500 focus:ring-2 focus:ring-orange-500 dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-extrabold text-stone-600 dark:text-stone-400 uppercase ml-4">{t("login.passwordLabel")}</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={8}
                  className="w-full rounded-3xl border-none bg-stone-50 p-4 text-stone-800 outline-none transition-all placeholder:text-stone-500 focus:ring-2 focus:ring-orange-500 dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-extrabold text-stone-600 dark:text-stone-400 uppercase ml-4">{t("login.confirmPasswordLabel")}</label>
                <input
                  type="password"
                  value={registerConfirmPassword}
                  onChange={(e) => setRegisterConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={8}
                  className="w-full rounded-3xl border-none bg-stone-50 p-4 text-stone-800 outline-none transition-all placeholder:text-stone-500 focus:ring-2 focus:ring-orange-500 dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
                  required
                />
              </div>

              <button
                disabled={loading || !isApiConfigured}
                className="mt-4 w-full rounded-3xl bg-stone-900 py-4 font-extrabold text-white shadow-xl shadow-stone-200 transition-all hover:bg-orange-600 active:scale-[0.98] disabled:opacity-50 dark:shadow-stone-950/60"
              >
                {loading ? t("login.loadingButton") : t("login.registerButton")}
              </button>

              <button
                type="button"
                onClick={switchToLogin}
                className="w-full text-center text-[10px] font-bold uppercase tracking-wider text-stone-600 transition hover:text-stone-900 dark:text-stone-500 dark:hover:text-stone-300"
              >
                {t("login.haveAccount")}
              </button>
            </form>
          )}

          {view === "forgot" && (
            <form onSubmit={handleForgotPassword} className="space-y-6">
              <p className="text-center text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                {t("login.forgotIntro")}
              </p>

              <div className="space-y-1">
                <label className="block text-[10px] font-extrabold text-stone-600 dark:text-stone-400 uppercase ml-4">{t("login.emailLabel")}</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t("login.emailPlaceholder")}
                  className="w-full rounded-3xl border-none bg-stone-50 p-4 text-stone-800 outline-none transition-all placeholder:text-stone-500 focus:ring-2 focus:ring-orange-500 dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
                  required
                />
              </div>

              <button
                disabled={loading || !isApiConfigured}
                className="mt-4 w-full rounded-3xl bg-stone-900 py-4 font-extrabold text-white shadow-xl shadow-stone-200 transition-all hover:bg-orange-600 active:scale-[0.98] disabled:opacity-50 dark:shadow-stone-950/60"
              >
                {loading ? t("login.loadingButton") : t("login.sendResetLink")}
              </button>

              <button
                type="button"
                onClick={switchToLogin}
                className="w-full text-center text-[10px] font-bold uppercase tracking-wider text-stone-600 transition hover:text-stone-900 dark:text-stone-500 dark:hover:text-stone-300"
              >
                {t("login.backToLogin")}
              </button>
            </form>
          )}

          {view === "reset" && (
            <form onSubmit={handleResetPassword} className="space-y-6">
              <p className="text-center text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                {t("login.resetIntro")}
              </p>

              <div className="space-y-1">
                <label className="block text-[10px] font-extrabold text-stone-600 dark:text-stone-400 uppercase ml-4">{t("login.newPasswordLabel")}</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={8}
                  className="w-full rounded-3xl border-none bg-stone-50 p-4 text-stone-800 outline-none transition-all placeholder:text-stone-500 focus:ring-2 focus:ring-orange-500 dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-extrabold text-stone-600 dark:text-stone-400 uppercase ml-4">{t("login.confirmPasswordLabel")}</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={8}
                  className="w-full rounded-3xl border-none bg-stone-50 p-4 text-stone-800 outline-none transition-all placeholder:text-stone-500 focus:ring-2 focus:ring-orange-500 dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
                  required
                />
              </div>

              <button
                disabled={loading || !isApiConfigured}
                className="mt-4 w-full rounded-3xl bg-stone-900 py-4 font-extrabold text-white shadow-xl shadow-stone-200 transition-all hover:bg-orange-600 active:scale-[0.98] disabled:opacity-50 dark:shadow-stone-950/60"
              >
                {loading ? t("login.loadingButton") : t("login.changePasswordButton")}
              </button>

              {!resetToken && (
                <button
                  type="button"
                  onClick={switchToLogin}
                  className="w-full text-center text-[10px] font-bold uppercase tracking-wider text-stone-600 transition hover:text-stone-900 dark:text-stone-500 dark:hover:text-stone-300"
                >
                  {t("login.backToLogin")}
                </button>
              )}
            </form>
          )}

          <footer className="mt-10 text-center">
            <p className="text-[10px] font-bold uppercase tracking-tighter text-stone-600 dark:text-stone-500">
              {t("login.footer")}
            </p>
            {view === "register" && (
              <button
                type="button"
                onClick={() => setIsPrivacyOpen(true)}
                className="mt-2 text-[10px] font-bold uppercase tracking-wider text-stone-600 underline transition hover:text-stone-900 dark:text-stone-500 dark:hover:text-stone-300"
              >
                {t("privacy.heading")}
              </button>
            )}
          </footer>
          {isPrivacyOpen && <PrivacyPolicyDialog onClose={() => setIsPrivacyOpen(false)} />}
        </div>
      </div>
    </div>
  )
}
