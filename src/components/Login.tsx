import { useState } from 'react'
import { isSupabaseConfigured, supabase } from '../supabaseClient'

type Theme = "light" | "dark"

interface LoginProps {
  theme: Theme
  onToggleTheme: () => void
}

export default function Login({ theme, onToggleTheme }: LoginProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isSupabaseConfigured) return

    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) alert(error.message)
    setLoading(false)
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#FDF8F3] p-6 transition-colors dark:bg-stone-950">
      <button
        type="button"
        onClick={onToggleTheme}
        className="absolute left-4 top-4 z-20 text-[10px] bg-white/60 backdrop-blur-md text-stone-500 px-4 py-2 rounded-2xl font-bold border border-stone-100 shadow-sm active:scale-95 transition-all dark:bg-stone-800/80 dark:border-stone-700 dark:text-stone-200"
        aria-label={theme === "dark" ? "Vaihda vaaleaan teemaan" : "Vaihda tummaan teemaan"}
      >
        {theme === "dark" ? "☀️ VAALEA" : "🌙 TUMMA"}
      </button>
      {/* Koristeelementti taustalla */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[-10%] left-[-10%] h-64 w-64 rounded-full bg-orange-100 opacity-60 blur-3xl animate-pulse dark:bg-orange-900/30"
      ></div>
      
      <div className="w-full max-w-sm relative">
        <div className="rounded-[3rem] border border-white bg-white/80 p-10 shadow-2xl shadow-stone-200 backdrop-blur-xl dark:border-stone-700 dark:bg-stone-900/85 dark:shadow-stone-950/60">
          
          <header className="flex flex-col items-center mb-10">
            <div className="w-20 h-20 bg-gradient-to-br from-orange-400 to-orange-600 rounded-[2.5rem] shadow-xl shadow-orange-200 flex items-center justify-center text-4xl mb-4 transform -rotate-6">
              🦎
            </div>
            <h1 className="text-3xl font-black text-stone-900 tracking-tight dark:text-white">Aamos</h1>
            <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-stone-400 dark:text-stone-300">Parta-agaman päiväkirja</p>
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
              <label className="block text-[10px] font-black text-stone-400 uppercase ml-4">Salasana</label>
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
          </form>

          <footer className="mt-10 text-center">
            <p className="text-[10px] font-bold uppercase tracking-tighter text-stone-300 dark:text-stone-500">
              Aamos v2.1 • 2026
            </p>
          </footer>
        </div>
      </div>
    </div>
  )
}