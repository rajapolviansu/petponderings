import { useEffect, useState } from "react"
import { DiaryEntry } from "./types"
import EntryForm from "./components/EntryForm"
import EntryList from "./components/EntryList"
import Stats from "./components/Stats"
import "./styles.css"

function App() {
  const [entries, setEntries] = useState<DiaryEntry[]>(() => {
    const saved = localStorage.getItem("agama-diary")
    return saved ? JSON.parse(saved) : []
  })

  const [editingId, setEditingId] = useState<string | null>(null)
  
  // UUSI: Suodatustila
  const [filter, setFilter] = useState<'all' | 'poop' | 'shed' | 'calcium'>('all')

  useEffect(() => {
    localStorage.setItem("agama-diary", JSON.stringify(entries))
  }, [entries])

  const addEntry = (entry: DiaryEntry) => setEntries((prev) => [entry, ...prev])
  
  const updateEntry = (updated: DiaryEntry) => {
    setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)))
    setEditingId(null)
  }

  const deleteEntry = (id: string) => {
    if (window.confirm("Haluatko varmasti poistaa tämän merkinnän?")) {
      setEntries((prev) => prev.filter((entry) => entry.id !== id))
    }
  }

  // UUSI: Suodatuslogiikka
  const filteredEntries = entries.filter(entry => {
    if (filter === 'poop') return entry.hasPooped
    if (filter === 'shed') return entry.isShedding
    if (filter === 'calcium') return entry.calciumGiven
    return true
  })

  const editingEntry = editingId ? entries.find((e) => e.id === editingId) ?? null : null

  return (
    <div className="mx-auto max-w-[800px] p-8">
      <header>
        <h1 className="text-center text-orange-600 text-3xl font-black mb-1">🦎 Parta-agama loki</h1>
        <p className="text-center text-gray-500 mb-8 font-medium italic">Seuraa Aamoksen hyvinvointia</p>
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

        {/* SUODATUSNAPIT */}
        <div className="flex flex-wrap gap-2 mb-6 px-1">
          <button 
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${filter === 'all' ? 'bg-gray-800 text-white shadow-md' : 'bg-white text-gray-500 border border-gray-100'}`}
          >
            KAIKKI
          </button>
          <button 
            onClick={() => setFilter('poop')}
            className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${filter === 'poop' ? 'bg-orange-500 text-white shadow-md' : 'bg-white text-orange-500 border border-orange-100'}`}
          >
            💩 KAKAT
          </button>
          <button 
            onClick={() => setFilter('shed')}
            className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${filter === 'shed' ? 'bg-blue-500 text-white shadow-md' : 'bg-white text-blue-500 border border-blue-100'}`}
          >
            🦎 NAHAT
          </button>
          <button 
            onClick={() => setFilter('calcium')}
            className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${filter === 'calcium' ? 'bg-yellow-500 text-white shadow-md' : 'bg-white text-yellow-600 border border-yellow-100'}`}
          >
            🦴 KALSIUM
          </button>
        </div>

        <EntryList
          entries={filteredEntries} // Käytetään suodatettua listaa
          editingId={editingId}
          onEdit={setEditingId}
          onDelete={deleteEntry}
        />
      </main>
    </div>
  )
}

export default App