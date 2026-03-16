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
  
  // Päivitetty filter-tyyppi sisältämään 'brumating'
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
      setEditingId(null) // Sulkee muokkausmuodon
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

  if (!session) return <Login />

  const filteredEntries = entries.filter(entry => {
    if (filter === 'poop') return entry.hasPooped
    if (filter === 'shed') return entry.isShedding
    if (filter === 'calcium') return entry.calciumGiven
    if (filter === 'brumating') return entry.is_brumating // Uusi filtteri
    return true
  })

  const displayedEntries = showAll ? filteredEntries : filteredEntries.slice(0, 1)
  const editingEntry = editingId ? entries.find((e) => e.id === editingId) ?? null : null

  return (
    <div className="mx-auto max-w-[800px] p-8">
      <header className="mb-12 pt-4 relative text-center">
        <div className="absolute right-0 top-0">
          <button onClick={() => supabase.auth.signOut()} className="text-[10px] bg-gray-100 text-gray-400 px-3 py-1 rounded-full font-bold">KIRJAUDU ULOS</button>
        </div>
        <h1 className="text-orange-600 text-3xl font-black mb-1">🦎 Parta-agama loki</h1>
        <p className="text-gray-400 text-xs uppercase tracking-widest font-bold">Kirjautuneena: {session.user.email}</p>
      </header>

      <main>
        {/* FILTTERIT - Lisätty LEPO kalsiumin viereen */}
        <div className="flex flex-wrap gap-2 mb-6 px-1">
          <button onClick={() => setFilter('all')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${filter === 'all' ? 'bg-gray-800 text-white' : 'bg-white text-gray-500 border border-gray-100'}`}>KAIKKI</button>
          <button onClick={() => setFilter('poop')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${filter === 'poop' ? 'bg-orange-500 text-white' : 'bg-white text-orange-500 border border-orange-100'}`}>💩 KAKAT</button>
          <button onClick={() => setFilter('shed')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${filter === 'shed' ? 'bg-blue-500 text-white' : 'bg-white text-blue-500 border border-blue-100'}`}>🦎 NAHAT</button>
          <button onClick={() => setFilter('calcium')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${filter === 'calcium' ? 'bg-yellow-500 text-white' : 'bg-white text-yellow-600 border border-yellow-100'}`}>🦴 KALSIUM</button>
          <button onClick={() => setFilter('brumating')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${filter === 'brumating' ? 'bg-indigo-500 text-white' : 'bg-white text-indigo-500 border border-indigo-100'}`}>❄️ LEPO</button>
        </div>

        <section className="mb-8">
          <div className="flex justify-between items-end mb-4 px-1">
            <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{showAll ? "Kaikki merkinnät" : "Uusin merkintä"}</h3>
            {filteredEntries.length > 1 && (
              <button onClick={() => setShowAll(!showAll)} className="text-[10px] font-extrabold text-orange-500 underline uppercase">
                {showAll ? "Näytä vähemmän" : `Näytä kaikki (${filteredEntries.length})`}
              </button>
            )}
          </div>

          <EntryList
            entries={displayedEntries}
            editingId={editingId}
            onEdit={setEditingId}
            onDelete={deleteEntry}
            onUpdate={updateEntry}
          />
        </section>

        <hr className="my-10 border-gray-100" />

        {/* EHDOTON NÄYTTÄMINEN: Jos muokkaus on päällä, alempi lomake piilotetaan */}
        {!editingId ? (
          <EntryForm
            onAdd={addEntry}
          />
        ) : (
          <div className="bg-gray-50 rounded-2xl p-6 border border-dashed border-gray-200 text-center">
            <p className="text-gray-400 text-sm italic">Muokkaus on auki ylempänä listalla.</p>
          </div>
        )}

        <Stats entries={entries} />
      </main>
    </div>
  )
}

export default App