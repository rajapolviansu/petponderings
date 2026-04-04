import { useEffect, useState } from "react"
import { DiaryEntry } from "./types"
import EntryForm from "./components/EntryForm"
import EntryList from "./components/EntryList"
import Stats from "./components/Stats"
import Login from "./components/Login"
import { supabase } from "./supabaseClient"
import "./styles.css"

function App() {
  const [session, setSession] = useState<any>(null)
  const [entries, setEntries] = useState<DiaryEntry[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'poop' | 'shed' | 'calcium' | 'brumating' | 'water'>('all')
  const [showAll, setShowAll] = useState(false)

  // Autentikaation hallinta
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })
    return () => subscription.unsubscribe()
  }, [])

  // Haetaan tiedot kun sessio on aktiivinen
  useEffect(() => {
    if (session) fetchEntries()
  }, [session])

  async function fetchEntries() {
    try {
      const { data, error } = await supabase
        .from('entries')
        .select('*')
        .order('date', { ascending: false })
      if (error) throw error
      setEntries(data || [])
    } catch (err: any) {
      console.error("Virhe tietoja haettaessa:", err.message)
    }
  }

  const addEntry = async (entry: DiaryEntry) => {
    try {
      const { data, error } = await supabase.from('entries').insert([entry]).select()
      if (error) throw error
      if (data) setEntries((prev) => [data[0], ...prev])
    } catch (err: any) { alert("Tallennus epäonnistui: " + err.message) }
  }
  
  const updateEntry = async (updated: DiaryEntry) => {
    try {
      const { error } = await supabase.from('entries').update(updated).eq('id', updated.id)
      if (error) throw error
      setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)))
      setEditingId(null)
    } catch (err: any) { alert("Päivitys epäonnistui: " + err.message) }
  }

  const deleteEntry = async (id: string) => {
    if (!window.confirm("Poistetaanko merkintä pysyvästi?")) return
    try {
      await supabase.from('entries').delete().eq('id', id)
      setEntries((prev) => prev.filter((entry) => entry.id !== id))
    } catch (err: any) { alert("Poisto epäonnistui: " + err.message) }
  }

  if (!session) return <Login />

  // Suodatuslogiikka
  const filteredEntries = entries.filter(entry => {
    if (filter === 'poop') return entry.hasPooped
    if (filter === 'shed') return entry.isShedding
    if (filter === 'calcium') return entry.calciumGiven
    if (filter === 'brumating') return entry.is_brumating
    if (filter === 'water') return Number(entry.water) > 0
    return true
  })

  // Näytetään joko 1 tai kaikki
  const displayedEntries = showAll ? filteredEntries : filteredEntries.slice(0, 3)

  return (
    <div className="min-h-screen bg-[#FDF8F3] text-stone-800 font-sans selection:bg-orange-200">
      <div className="mx-auto max-w-[760px] px-4 pb-24 pt-0 sm:p-6 sm:pb-24">
        
        {/* HEADER */}
        <header className="mb-10 pt-8 flex flex-col items-center relative text-center">
          <button 
            onClick={() => supabase.auth.signOut()} 
            className="absolute right-0 top-0 text-[10px] bg-white/50 backdrop-blur-md text-stone-400 px-4 py-2 rounded-2xl font-bold border border-stone-100 shadow-sm active:scale-95 transition-all"
          >
            LOGOUT
          </button>
          
          <div className="w-16 h-16 bg-gradient-to-br from-orange-400 to-orange-600 rounded-[2rem] shadow-xl shadow-orange-200 flex items-center justify-center text-3xl mb-4">
            🦎
          </div>
          <h1 className="text-3xl font-black text-stone-900 tracking-tight leading-none">Aamos Loki</h1>
          <p className="text-stone-400 text-[10px] uppercase tracking-[0.2em] font-bold mt-3">
            {session.user.email}
          </p>
        </header>

        <main className="space-y-8">
          
          {/* STATS-KORTIT */}
          <section className="animate-in fade-in slide-in-from-bottom-4 duration-700">
             <Stats entries={entries} />
          </section>

          {/* FILTTERIT */}
          <div className="rounded-[1.75rem] border border-stone-200/80 bg-white p-2 shadow-sm">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
              {[
                { id: 'all', label: 'Kaikki', icon: '✨' },
                { id: 'poop', label: 'Uloste', icon: '💩' },
                { id: 'shed', label: 'Takin vaihto', icon: '🦎' },
                { id: 'calcium', label: 'Kalsium', icon: '🦴' },
                { id: 'brumating', label: 'Lepo', icon: '❄️' },
                { id: 'water', label: 'Vesi', icon: '💧' }
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFilter(f.id as any)}
                  className={`flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-[10px] sm:text-[11px] font-black tracking-wide transition-all ${
                    filter === f.id
                      ? 'bg-stone-800 text-white shadow-md shadow-stone-200'
                      : 'bg-stone-50 text-stone-500 hover:bg-stone-100 hover:text-stone-700'
                  }`}
                >
                  <span>{f.icon}</span>
                  <span className="leading-tight text-center">{f.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* MERKINNÄT LISTA */}
          <section className="space-y-4">
            <div className="flex justify-between items-end px-2">
              <h3 className="text-[10px] font-black text-stone-400 uppercase tracking-[0.15em]">
                {showAll ? "Kaikki merkinnät" : "Uusin merkintä"}
              </h3>
              {filteredEntries.length > 1 && (
                <button 
                  onClick={() => setShowAll(!showAll)} 
                  className="text-xs font-bold text-orange-600 hover:text-orange-700 transition-colors"
                >
                  {showAll ? "Näytä uusin" : `Arkisto (${filteredEntries.length})`}
                </button>
              )}
            </div>

            <div className="transition-all duration-500">
              <EntryList
                entries={displayedEntries}
                editingId={editingId}
                onEdit={setEditingId}
                onDelete={deleteEntry}
                onUpdate={updateEntry}
              />
            </div>
          </section>

          <hr className="border-stone-200/50 my-10" />

          {/* LOMAKE - Piilotetaan kun muokkaus on päällä */}
          <section className="pt-4">
            {!editingId ? (
              <div className="bg-white rounded-[2.5rem] p-8 shadow-2xl shadow-stone-200/50 border border-white">
                <h2 className="text-xl font-black text-stone-800 mb-6 text-center italic tracking-tight">Mitä Aamokselle kuuluu?</h2>
                <EntryForm onAdd={addEntry} />
              </div>
            ) : (
              <div className="bg-orange-50/50 rounded-[2.5rem] p-8 border-2 border-dashed border-orange-200 text-center">
                <p className="text-orange-700/60 text-sm font-medium italic">
                  Muokkaus on auki ylempänä listassa...
                </p>
              </div>
            )}
          </section>

        </main>
      </div>
    </div>
  )
}

export default App