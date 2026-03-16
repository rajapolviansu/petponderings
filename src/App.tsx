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
  const [isLoading, setIsLoading] = useState(true)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'poop' | 'shed' | 'calcium'>('all')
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
    if (session) {
      fetchEntries()
    }
  }, [session])

  async function fetchEntries() {
    try {
      setIsLoading(true)
      const { data, error } = await supabase
        .from('entries')
        .select('*')
        .order('date', { ascending: false })

      if (error) throw error
      setEntries(data || [])
    } catch (err: any) {
      console.error("Virhe:", err.message)
    } finally {
      setIsLoading(false)
    }
  }

  const addEntry = async (entry: DiaryEntry) => {
    try {
      const { data, error } = await supabase.from('entries').insert([entry]).select()
      if (error) throw error
      if (data) setEntries((prev) => [data[0], ...prev])
    } catch (err: any) {
      alert("Tallennus epäonnistui: " + err.message)
    }
  }
  
  const updateEntry = async (updated: DiaryEntry) => {
    try {
      const { error } = await supabase.from('entries').update(updated).eq('id', updated.id)
      if (error) throw error
      setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)))
      setEditingId(null)
    } catch (err: any) {
      alert("Päivitys epäonnistui: " + err.message)
    }
  }

  const deleteEntry = async (id: string) => {
    if (!window.confirm("Poistetaanko merkintä pysyvästi?")) return
    try {
      const { error } = await supabase.from('entries').delete().eq('id', id)
      if (error) throw error
      setEntries((prev) => prev.filter((entry) => entry.id !== id))
    } catch (err: any) {
      alert("Poisto epäonnistui: " + err.message)
    }
  }

  if (!session) {
    return <Login />
  }

  const filteredEntries = entries.filter(entry => {
    if (filter === 'poop') return entry.hasPooped
    if (filter === 'shed') return entry.isShedding
    if (filter === 'calcium') return entry.calciumGiven
    return true
  })

  // --- KORJATTU TÄSTÄ ---
  // Määritetään näytettävät merkinnät: Jos showAll on false, otetaan vain 1
  const displayedEntries = showAll ? filteredEntries : filteredEntries.slice(0, 1)

  const editingEntry = editingId ? entries.find((e) => e.id === editingId) ?? null : null

  return (
    <div className="mx-auto max-w-[800px] p-8">
      <header className="mb-12 pt-4 relative text-center">
        <div className="absolute right-0 top-0">
          <button 
            onClick={() => supabase.auth.signOut()}
            className="text-[10px] bg-gray-100 hover:bg-red-50 text-gray-400 hover:text-red-500 px-3 py-1 rounded-full font-bold transition-colors"
          >
            KIRJAUDU ULOS
          </button>
        </div>
        <h1 className="text-orange-600 text-3xl font-black mb-1">🦎 Parta-agama loki</h1>
        <p className="text-gray-400 text-xs uppercase tracking-widest font-bold">
          Kirjautuneena: {session.user.email}
        </p>
      </header>

      <main>
        {/* FILTTERIT YLHÄÄLLÄ */}
        <div className="flex flex-wrap gap-2 mb-6 px-1">
          <button onClick={() => setFilter('all')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${filter === 'all' ? 'bg-gray-800 text-white shadow-md' : 'bg-white text-gray-500 border border-gray-100'}`}>KAIKKI</button>
          <button onClick={() => setFilter('poop')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${filter === 'poop' ? 'bg-orange-500 text-white shadow-md' : 'bg-white text-orange-500 border border-orange-100'}`}>💩 KAKAT</button>
          <button onClick={() => setFilter('shed')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${filter === 'shed' ? 'bg-blue-500 text-white shadow-md' : 'bg-white text-blue-500 border border-blue-100'}`}>🦎 NAHAT</button>
          <button onClick={() => setFilter('calcium')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${filter === 'calcium' ? 'bg-yellow-500 text-white shadow-md' : 'bg-white text-yellow-600 border border-yellow-100'}`}>🦴 KALSIUM</button>
        </div>

        {/* MERKINNÄT FILTTEREIDEN ALLA */}
        <section className="mb-8">
          <div className="flex justify-between items-end mb-4 px-1">
            <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
              {showAll ? "Kaikki merkinnät" : "Uusin merkintä"}
            </h3>
            
            {/* "NÄYTÄ KAIKKI" -NAPPI, ilmestyy jos merkintöjä on enemmän kuin 1 */}
            {filteredEntries.length > 1 && (
              <button 
                onClick={() => setShowAll(!showAll)}
                className="text-[10px] font-extrabold text-orange-500 hover:text-orange-700 underline decoration-2 underline-offset-4 uppercase transition-colors"
              >
                {showAll ? "Näytä vähemmän" : `Näytä kaikki (${filteredEntries.length})`}
              </button>
            )}
          </div>

          {isLoading ? (
            <div className="text-center py-10 text-gray-400 italic">Ladataan...</div>
          ) : (
            <EntryList
              entries={displayedEntries}
              editingId={editingId}
              onEdit={setEditingId}
              onDelete={deleteEntry}
              onUpdate={updateEntry}
            />
          )}
        </section>

        <hr className="my-10 border-gray-100" />

        {/* LOMAKE ALIMPANA */}
        <EntryForm
          key={editingEntry?.id ?? "new"}
          editingEntry={editingEntry}
          onAdd={addEntry}
          onUpdate={updateEntry}
          onCancelEdit={() => setEditingId(null)}
        />

        <Stats entries={entries} />
      </main>
    </div>
  )
}

export default App