import { useEffect, useState } from "react"
import { DiaryEntry } from "./types"
import EntryForm from "./components/EntryForm"
import EntryList from "./components/EntryList"
import Stats from "./components/Stats" // 1. TUO STATS-KOMPONENTTI TÄSTÄ
import "./styles.css"

function App() {
  const [entries, setEntries] = useState<DiaryEntry[]>(() => {
    const saved = localStorage.getItem("agama-diary")
    return saved ? JSON.parse(saved) : []
  })

  useEffect(() => {
    localStorage.setItem("agama-diary", JSON.stringify(entries))
  }, [entries])

  const [editingId, setEditingId] = useState<string | null>(null)

  const addEntry = (entry: DiaryEntry) => {
    setEntries((prev) => [entry, ...prev])
  }

  const updateEntry = (updated: DiaryEntry) => {
    setEntries((prev) =>
      prev.map((e) => (e.id === updated.id ? updated : e))
    )
    setEditingId(null)
  }

  const deleteEntry = (id: string) => {
    if (window.confirm("Haluatko varmasti poistaa tämän merkinnän?")) {
      setEntries((prev) => prev.filter((entry) => entry.id !== id))
      setEditingId((current) => (current === id ? null : current))
    }
  }

  const editingEntry = editingId
    ? entries.find((e) => e.id === editingId) ?? null
    : null

  return (
    <div className="mx-auto max-w-[800px] p-8">
      <header>
        <h1 className="text-center text-orange-600 text-3xl font-black mb-1">🦎 Parta-agama loki</h1>
        <p className="text-center text-gray-500 mb-8 font-medium">Pysy mukana dinosauruksesi hyvinvoinnissa</p>
      </header>

      <main>
        {/* LOMAKE */}
        <EntryForm
          key={editingEntry?.id ?? "new"}
          editingEntry={editingEntry}
          onAdd={addEntry}
          onUpdate={updateEntry}
          onCancelEdit={() => setEditingId(null)}
        />

        {/* 2. STATISTIIKKA TÄHÄN VÄLIIN */}
        <Stats entries={entries} />

        <hr className="my-8 border-gray-100" />

        {/* LISTA */}
        <EntryList
          entries={entries}
          editingId={editingId}
          onEdit={setEditingId}
          onDelete={deleteEntry}
        />
      </main>
    </div>
  )
}

export default App