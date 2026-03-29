import { useState } from 'react'
import { isSupabaseConfigured, supabase } from '../supabaseClient'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) alert(error.message)
    setLoading(false)
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#FDF8F3] p-6">
      {/* Koristeelementti taustalla */}
      <div className="absolute top-[-10%] left-[-10%] w-64 h-64 bg-orange-100 rounded-full blur-3xl opacity-60 animate-pulse"></div>
      
      <div className="w-full max-w-sm relative">
        <div className="bg-white/80 backdrop-blur-xl p-10 rounded-[3rem] shadow-2xl shadow-stone-200 border border-white">
          
          <header className="flex flex-col items-center mb-10">
            <div className="w-20 h-20 bg-gradient-to-br from-orange-400 to-orange-600 rounded-[2.5rem] shadow-xl shadow-orange-200 flex items-center justify-center text-4xl mb-4 transform -rotate-6">
              🦎
            </div>
            <h1 className="text-3xl font-black text-stone-900 tracking-tight">Aamos</h1>
            <p className="text-stone-400 text-[10px] font-bold uppercase tracking-widest mt-2">Parta-agaman päiväkirja</p>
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
                className="w-full p-4 bg-stone-50 border-none rounded-3xl text-stone-800 placeholder:text-stone-300 focus:ring-2 focus:ring-orange-200 transition-all outline-none"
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
                className="w-full p-4 bg-stone-50 border-none rounded-3xl text-stone-800 placeholder:text-stone-300 focus:ring-2 focus:ring-orange-200 transition-all outline-none"
                required 
              />
            </div>

            <button 
              disabled={loading}
              className="w-full bg-stone-900 text-white font-black py-4 rounded-3xl shadow-xl shadow-stone-200 hover:bg-orange-600 active:scale-[0.98] transition-all disabled:opacity-50 mt-4"
            >
              {loading ? 'HETKI...' : 'KIRJAUDU SISÄÄN'}
            </button>
          </form>

          <footer className="mt-10 text-center">
            <p className="text-[10px] text-stone-300 font-bold uppercase tracking-tighter">
              Aamos v2.0 • 2026
            </p>
          </footer>
        </div>
      </div>
    </div>
  )
}