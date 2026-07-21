import { useEffect, useState } from 'react'
import { getAuthRedirectUrl, isSupabaseConfigured, supabase } from '../supabaseClient'

type Theme = "light" | "dark"
type LoginView = "login" | "register" | "forgot" | "reset"

interface LoginProps {
  theme: Theme
  onToggleTheme: () => void
  passwordRecovery?: boolean
  onPasswordRecoveryComplete?: () => void
}

export default function Login({
  theme,
  onToggleTheme,
  passwordRecovery = false,
  onPasswordRecoveryComplete,
}: LoginProps) {
  const [view, setView] = useState<LoginView>(passwordRecovery ? "reset" : "login")
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (passwordRecovery) {
      setView("reset")
    }
  }, [passwordRecovery])

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setView("reset")
        setNotice(null)
        setError(null)
      }
    })
    return () => subscription.unsubscribe()
  }, [])

  const resetFeedback = () => {
    setNotice(null)
    setError(null)
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isSupabaseConfigured) return

    setLoading(true)
    resetFeedback()
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
    if (signInError) setError(signInError.message)
    setLoading(false)
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isSupabaseConfigured) return

    if (password.length < 6) {
      setError("Salasanan on oltava vähintään 6 merkkiä pitkä.")
      return
    }

    if (password !== registerConfirmPassword) {
      setError("Salasanat eivät täsmää.")
      return
    }

    setLoading(true)
    resetFeedback()
    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: getAuthRedirectUrl() },
    })
    if (signUpError) {
      setError(signUpError.message)
    } else if (!data.session) {
      setNotice("Tili luotu! Vahvista sähköpostiosoitteesi klikkaamalla sähköpostiisi lähetettyä linkkiä.")
      setPassword('')
      setRegisterConfirmPassword('')
      setView("login")
    }
    setLoading(false)
  }

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isSupabaseConfigured) return

    setLoading(true)
    resetFeedback()
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: getAuthRedirectUrl(),
    })
    if (resetError) {
      setError(resetError.message)
    } else {
      setNotice(
        "Palautuslinkki lähetettiin sähköpostiisi. Avaa linkki ja aseta uusi salasana."
      )
    }
    setLoading(false)
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isSupabaseConfigured) return

    if (newPassword.length < 6) {
      setError("Salasanan on oltava vähintään 6 merkkiä pitkä.")
      return
    }

    if (newPassword !== confirmPassword) {
      setError("Salasanat eivät täsmää.")
      return
    }

    setLoading(true)
    resetFeedback()
    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword })
    if (updateError) {
      setError(updateError.message)
      setLoading(false)
      return
    }

    if (passwordRecovery) {
      setNotice("Salasana vaihdettu onnistuneesti.")
      onPasswordRecoveryComplete?.()
    } else {
      setNotice("Salasana vaihdettu. Voit nyt kirjautua sisään uudella salasanallasi.")
      setView("login")
    }
    setNewPassword("")
    setConfirmPassword("")
    setLoading(false)
  }

  const switchToLogin = () => {
    resetFeedback()
    setView("login")
    onPasswordRecoveryComplete?.()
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
    <div className="relative flex min-h-screen flex-col bg-[#FDF8F3] p-6 transition-colors dark:bg-stone-950">
      {/* Koristeelementti taustalla */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[-10%] left-[-10%] h-64 w-64 rounded-full bg-orange-100 opacity-60 blur-3xl animate-pulse dark:bg-orange-900/30"
      ></div>

      <div className="z-20 w-full max-w-sm mx-auto mb-6">
        <button
          type="button"
          onClick={onToggleTheme}
          className="text-[10px] bg-white/60 backdrop-blur-md text-stone-500 px-4 py-2 rounded-2xl font-bold border border-stone-100 shadow-sm active:scale-95 transition-all dark:bg-stone-800/80 dark:border-stone-700 dark:text-stone-200"
          aria-label={theme === "dark" ? "Vaihda vaaleaan teemaan" : "Vaihda tummaan teemaan"}
        >
          {theme === "dark" ? "☀️ VAALEA" : "🌙 TUMMA"}
        </button>
      </div>

      <div className="flex flex-1 w-full max-w-sm mx-auto flex-col justify-center relative">
        <div className="rounded-[3rem] border border-white bg-white/80 p-10 shadow-2xl shadow-stone-200 backdrop-blur-xl dark:border-stone-700 dark:bg-stone-900/85 dark:shadow-stone-950/60">
          
          <header className="flex flex-col items-center mb-10">
            <div className="w-20 h-20 bg-gradient-to-br from-orange-400 to-orange-600 rounded-[2.5rem] shadow-xl shadow-orange-200 flex items-center justify-center text-4xl mb-4 transform -rotate-6">
              🐾
            </div>
            <h1 className="text-3xl font-black text-stone-900 tracking-tight dark:text-white">Pet Ponderings</h1>
            <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-stone-400 dark:text-stone-300">Kaikkien lemmikkien päiväkirja</p>
          </header>

          {!isSupabaseConfigured && (
            <div
              role="alert"
              className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-[11px] font-bold leading-snug text-amber-900"
            >
              Supabase ei ole konfiguroitu. Lisää tiedostoon <code className="rounded bg-white/80 px-1">.env</code>{' '}
              rivit <code className="rounded bg-white/80 px-1">VITE_SUPABASE_URL</code> /{' '}
              <code className="rounded bg-white/80 px-1">SUPABASE_URL</code> ja vastaavat anon-avaimet, sitten käynnistä{' '}
              <code className="rounded bg-white/80 px-1">npm run dev</code> uudelleen.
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
                <label className="block text-[10px] font-black text-stone-400 uppercase ml-4">Sähköposti</label>
                <input 
                  type="email" 
                  value={email} 
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nimi@esimerkki.com"
                  className="w-full rounded-3xl border-none bg-stone-50 p-4 text-stone-800 outline-none transition-all placeholder:text-stone-300 focus:ring-2 focus:ring-orange-200 dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
                  required 
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between pr-4">
                  <label className="block text-[10px] font-black text-stone-400 uppercase ml-4">Salasana</label>
                  <button
                    type="button"
                    onClick={switchToForgot}
                    disabled={!isSupabaseConfigured}
                    className="text-[10px] font-bold text-orange-600 transition hover:text-orange-700 disabled:cursor-not-allowed disabled:opacity-50 dark:text-orange-400 dark:hover:text-orange-300"
                  >
                    Unohditko salasanasi?
                  </button>
                </div>
                <input 
                  type="password" 
                  value={password} 
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-3xl border-none bg-stone-50 p-4 text-stone-800 outline-none transition-all placeholder:text-stone-300 focus:ring-2 focus:ring-orange-200 dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
                  required 
                />
              </div>

              <button
                disabled={loading || !isSupabaseConfigured}
                className="mt-4 w-full rounded-3xl bg-stone-900 py-4 font-black text-white shadow-xl shadow-stone-200 transition-all hover:bg-orange-600 active:scale-[0.98] disabled:opacity-50 dark:shadow-stone-950/60"
              >
                {loading ? 'HETKI...' : 'KIRJAUDU SISÄÄN'}
              </button>

              <button
                type="button"
                onClick={switchToRegister}
                disabled={!isSupabaseConfigured}
                className="w-full text-center text-[10px] font-bold uppercase tracking-wider text-stone-400 transition hover:text-stone-600 disabled:cursor-not-allowed disabled:opacity-50 dark:text-stone-500 dark:hover:text-stone-300"
              >
                Ei vielä tiliä? Rekisteröidy
              </button>
            </form>
          )}

          {view === "register" && (
            <form onSubmit={handleRegister} className="space-y-6">
              <div className="space-y-1">
                <label className="block text-[10px] font-black text-stone-400 uppercase ml-4">Sähköposti</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nimi@esimerkki.com"
                  className="w-full rounded-3xl border-none bg-stone-50 p-4 text-stone-800 outline-none transition-all placeholder:text-stone-300 focus:ring-2 focus:ring-orange-200 dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black text-stone-400 uppercase ml-4">Salasana</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={6}
                  className="w-full rounded-3xl border-none bg-stone-50 p-4 text-stone-800 outline-none transition-all placeholder:text-stone-300 focus:ring-2 focus:ring-orange-200 dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black text-stone-400 uppercase ml-4">Vahvista salasana</label>
                <input
                  type="password"
                  value={registerConfirmPassword}
                  onChange={(e) => setRegisterConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={6}
                  className="w-full rounded-3xl border-none bg-stone-50 p-4 text-stone-800 outline-none transition-all placeholder:text-stone-300 focus:ring-2 focus:ring-orange-200 dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
                  required
                />
              </div>

              <button
                disabled={loading || !isSupabaseConfigured}
                className="mt-4 w-full rounded-3xl bg-stone-900 py-4 font-black text-white shadow-xl shadow-stone-200 transition-all hover:bg-orange-600 active:scale-[0.98] disabled:opacity-50 dark:shadow-stone-950/60"
              >
                {loading ? "HETKI..." : "REKISTERÖIDY"}
              </button>

              <button
                type="button"
                onClick={switchToLogin}
                className="w-full text-center text-[10px] font-bold uppercase tracking-wider text-stone-400 transition hover:text-stone-600 dark:text-stone-500 dark:hover:text-stone-300"
              >
                Onko sinulla jo tili? Kirjaudu sisään
              </button>
            </form>
          )}

          {view === "forgot" && (
            <form onSubmit={handleForgotPassword} className="space-y-6">
              <p className="text-center text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                Syötä sähköpostiosoitteesi, niin lähetämme sinulle linkin salasanan vaihtamiseen.
              </p>

              <div className="space-y-1">
                <label className="block text-[10px] font-black text-stone-400 uppercase ml-4">Sähköposti</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nimi@esimerkki.com"
                  className="w-full rounded-3xl border-none bg-stone-50 p-4 text-stone-800 outline-none transition-all placeholder:text-stone-300 focus:ring-2 focus:ring-orange-200 dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
                  required
                />
              </div>

              <button
                disabled={loading || !isSupabaseConfigured}
                className="mt-4 w-full rounded-3xl bg-stone-900 py-4 font-black text-white shadow-xl shadow-stone-200 transition-all hover:bg-orange-600 active:scale-[0.98] disabled:opacity-50 dark:shadow-stone-950/60"
              >
                {loading ? "HETKI..." : "LÄHETÄ PALAUTUSLINKKI"}
              </button>

              <button
                type="button"
                onClick={switchToLogin}
                className="w-full text-center text-[10px] font-bold uppercase tracking-wider text-stone-400 transition hover:text-stone-600 dark:text-stone-500 dark:hover:text-stone-300"
              >
                Takaisin kirjautumiseen
              </button>
            </form>
          )}

          {view === "reset" && (
            <form onSubmit={handleResetPassword} className="space-y-6">
              <p className="text-center text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                Aseta uusi salasana tilillesi.
              </p>

              <div className="space-y-1">
                <label className="block text-[10px] font-black text-stone-400 uppercase ml-4">Uusi salasana</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={6}
                  className="w-full rounded-3xl border-none bg-stone-50 p-4 text-stone-800 outline-none transition-all placeholder:text-stone-300 focus:ring-2 focus:ring-orange-200 dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black text-stone-400 uppercase ml-4">Vahvista salasana</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={6}
                  className="w-full rounded-3xl border-none bg-stone-50 p-4 text-stone-800 outline-none transition-all placeholder:text-stone-300 focus:ring-2 focus:ring-orange-200 dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
                  required
                />
              </div>

              <button
                disabled={loading || !isSupabaseConfigured}
                className="mt-4 w-full rounded-3xl bg-stone-900 py-4 font-black text-white shadow-xl shadow-stone-200 transition-all hover:bg-orange-600 active:scale-[0.98] disabled:opacity-50 dark:shadow-stone-950/60"
              >
                {loading ? "HETKI..." : "VAIHDA SALASANA"}
              </button>

              {!passwordRecovery && (
                <button
                  type="button"
                  onClick={switchToLogin}
                  className="w-full text-center text-[10px] font-bold uppercase tracking-wider text-stone-400 transition hover:text-stone-600 dark:text-stone-500 dark:hover:text-stone-300"
                >
                  Takaisin kirjautumiseen
                </button>
              )}
            </form>
          )}

          <footer className="mt-10 text-center">
            <p className="text-[10px] font-bold uppercase tracking-tighter text-stone-300 dark:text-stone-500">
              Pet Ponderings • 2026
            </p>
          </footer>
        </div>
      </div>
    </div>
  )
}
