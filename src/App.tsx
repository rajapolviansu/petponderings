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
  const [filter, setFilter] = useState<'all' | 'poop' | 'shed' | 'calcium' | 'brumating'>('all')
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })
    return () => subscription.unsubscribe()
  }, [])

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
      console.error("Virhe:", err.message)
    }
  }

  const addEntry = async (entry: DiaryEntry) => {
    try {
      const { data, error } = await supabase.from('entries').insert([entry]).select()
      if (error) throw error
      if (data) setEntries((prev) => [data[0], ...prev])
    } catch (err: any) { alert(err.message) }
  }
  
  const updateEntry = async (updated: DiaryEntry) => {
    try {
      const { error } = await supabase.from('entries').update(updated).eq('id', updated.id)
      if (error) throw error
      setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)))
      setEditingId(null)
    } catch (err: any) { alert(err.message) }
  }

  const deleteEntry = async (id: string) => {
    if (!window.confirm("Poistetaanko merkintä pysyvästi?")) return
    try {
      await supabase.from('entries').delete().eq('id', id)
      setEntries((prev) => prev.filter((entry) => entry.id !== id))
    } catch (err: any) { alert(err.message) }
  }

  if (!session) return <Login />

  const filteredEntries = entries.filter(entry => {
    if (filter === 'poop') return entry.hasPooped
    if (filter === 'shed') return entry.isShedding
    if (filter === 'calcium') return entry.calciumGiven
    if (filter === 'brumating') return entry.is_brumating
    return true
  })

  const displayedEntries = showAll ? filteredEntries : filteredEntries.slice(0, 1)

  return (
    // Taustaväri on nyt lämmin hiekka/kerma
    <div className="min-h-screen bg-[#FDF8F3] text-stone-800 font-sans selection:bg-orange-200">
      <div className="mx-auto max-w-[600px] p-6 pb-24">
        
        {/* HEADER: Siistitty ja ilmava */}
        <header className="mb-10 pt-8 flex flex-col items-center relative">
          <button 
            onClick={() => supabase.auth.signOut()} 
            className="absolute right-0 top-0 text-[10px] bg-white/50 backdrop-blur-md text-stone-400 px-4 py-2 rounded-2xl font-bold border border-stone-100 shadow-sm active:scale-95 transition-all"
          >
            LOGOUT
          </button>
          
          <div className="w-16 h-16 bg-gradient-to-br from-orange-400 to-orange-600 rounded-[2rem] shadow-xl shadow-orange-200 flex items-center justify-center text-3xl mb-4">
            🦎
          </div>
          <h1 className="text-3xl font-black text-stone-900 tracking-tight">Agama Loki</h1>
          <p className="text-stone-400 text-[10px] uppercase tracking-[0.2em] font-bold mt-2">
            {session.user.email.split('@')[0]}
          </p>
        </header>

        <main className="space-y-8">
          
          {/* STATS: Nyt heti ylhäällä visualisoimassa tilannetta */}
          <section className="animate-in fade-in slide-in-from-bottom-4 duration-700">
             <Stats entries={entries} />
          </section>

          {/* FILTTERIT: Pillerimäiset napit */}
          <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
            {[
              { id: 'all', label: 'Kaikki', icon: '✨' },
              { id: 'poop', label: 'Kakat', icon: '💩' },
              { id: 'shed', label: 'Nahat', icon: '🦎' },
              { id: 'calcium', label: 'Kalsium', icon: '🦴' },
              { id: 'brumating', label: 'Lepo', icon: '❄️' }
            ].map((f) => (
              <button 
                key={f.id}
                onClick={() => setFilter(f.id as any)} 
                className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold whitespace-nowrap transition-all shadow-sm ${
                  filter === f.id 
                  ? 'bg-stone-800 text-white shadow-stone-200 scale-105' 
                  : 'bg-white text-stone-500 border border-stone-100 hover:border-orange-200'
                }`}
              >
                <span>{f.icon}</span> {f.label}
              </button>
            ))}
          </div>

          {/* MERKINNÄT: Korttimainen ulkoasu */}
          <section className="space-y-4">
            <div className="flex justify-between items-end px-2">
              <h3 className="text-xs font-black text-stone-400 uppercase tracking-widest">
                {showAll ? "Kaikki tapahtumat" : "Viimeisin havainto"}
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

          {/* LOMAKE: Pehmeä nosto */}
          <section className="pt-4">
            {!editingId ? (
              <div className="bg-white rounded-[2.5rem] p-8 shadow-2xl shadow-stone-200/50 border border-white">
                <h2 className="text-xl font-black text-stone-800 mb-6 text-center italic">Mitä kuuluu tänään?</h2>
                <EntryForm onAdd={addEntry} />
              </div>
            ) : (
              <div className="bg-orange-50/50 rounded-[2.5rem] p-8 border-2 border-dashed border-orange-200 text-center">
                <p className="text-orange-700/60 text-sm font-medium italic">
                  Muokkaat merkintää ylempänä...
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