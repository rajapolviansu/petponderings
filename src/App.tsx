import { useEffect, useState } from "react"
import { DiaryEntry } from "./types"
import EntryForm from "./components/EntryForm"
import EntryList from "./components/EntryList"
import Stats from "./components/Stats"
import { supabase } from "./supabaseClient"
import "./styles.css"

function App() {
  const [entries, setEntries] = useState<DiaryEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'poop' | 'shed' | 'calcium'>('all')

  // 1. HAETAAN TIEDOT PILVESTÄ
  useEffect(() => {
    fetchEntries()
  }, [])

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
      console.error("Virhe haettaessa tietoja:", err.message)
    } finally {
      setIsLoading(false)
    }
  }

  // 2. LISÄTÄÄN MERKINTÄ
  const addEntry = async (entry: DiaryEntry) => {
    try {
      const { data, error } = await supabase
        .from('entries')
        .insert([entry])
        .select()

      if (error) throw error
      if (data) setEntries((prev) => [data[0], ...prev])
    } catch (err: any) {
      alert("Tallennus epäonnistui: " + err.message)
    }
  }
  
  // 3. PÄIVITETÄÄN MERKINTÄ
  const updateEntry = async (updated: DiaryEntry) => {
    try {
      const { error } = await supabase
        .from('entries')
        .update(updated)
        .eq('id', updated.id)

      if (error) throw error
      setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)))
      setEditingId(null)
    } catch (err: any) {
      alert("Päivitys epäonnistui: " + err.message)
    }
  }

  // 4. POISTETAAN MERKINTÄ
  const deleteEntry = async (id: string) => {
    if (!window.confirm("Haluatko varmasti poistaa tämän merkinnän pysyvästi?")) return

    try {
      const { error } = await supabase
        .from('entries')
        .delete()
        .eq('id', id)

      if (error) throw error
      setEntries((prev) => prev.filter((entry) => entry.id !== id))
    } catch (err: any) {
      alert("Poisto epäonnistui: " + err.message)
    }
  }

  const filteredEntries = entries.filter(entry => {
    if (filter === 'poop') return entry.hasPooped
    if (filter === 'shed') return entry.isShedding
    if (filter === 'calcium') return entry.calciumGiven
    return true
  })

  const editingEntry = editingId ? entries.find((e) => e.id === editingId) ?? null : null

  return (
    <div className="mx-auto max-w-[800px] p-8">
      <header className="mb-12 pt-4">
        <h1 className="text-center text-orange-600 text-3xl font-black mb-1">🦎 Parta-agama loki</h1>
        <p className="text-center text-gray-400 text-xs uppercase tracking-widest font-bold">
          {isLoading ? "Päivitetään..." : "Pilvitallennus käytössä"}
        </p>
      </header>

      <main>
        <EntryForm
          key={editingEntry?.id ?? "new"}
          editingEntry={editingEntry}
          onAdd={addEntry}
          onUpdate={updateEntry}
          onCancelEdit={() => setEditingId(null)}
        />

        <Stats entries={entries} />

        <hr className="my-8 border-gray-100" />

        <div className="flex flex-wrap gap-2 mb-6 px-1">
          <button onClick={() => setFilter('all')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${filter === 'all' ? 'bg-gray-800 text-white shadow-md' : 'bg-white text-gray-500 border border-gray-100'}`}>KAIKKI</button>
          <button onClick={() => setFilter('poop')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${filter === 'poop' ? 'bg-orange-500 text-white shadow-md' : 'bg-white text-orange-500 border border-orange-100'}`}>💩 KAKAT</button>
          <button onClick={() => setFilter('shed')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${filter === 'shed' ? 'bg-blue-500 text-white shadow-md' : 'bg-white text-blue-500 border border-blue-100'}`}>🦎 NAHAT</button>
          <button onClick={() => setFilter('calcium')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${filter === 'calcium' ? 'bg-yellow-500 text-white shadow-md' : 'bg-white text-yellow-600 border border-yellow-100'}`}>🦴 KALSIUM</button>
        </div>

        {isLoading && entries.length === 0 ? (
          <div className="text-center py-10 animate-pulse text-gray-400">
            Ladataan Aamoksen tietoja...
          </div>
        ) : (
          <EntryList
            entries={filteredEntries}
            editingId={editingId}
            onEdit={setEditingId}
            onDelete={deleteEntry}
          />
        )}
      </main>
    </div>
  )
}

export default App