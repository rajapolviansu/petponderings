import { useEffect, useState } from "react"
import { DiaryEntry } from "./types"
import EntryForm from "./components/EntryForm"
import EntryList from "./components/EntryList"
import "./styles.css"

function App() {
  // Ladataan tallennetut merkinnät heti kun sovellus käynnistyy
  const [entries, setEntries] = useState<DiaryEntry[]>(() => {
    const saved = localStorage.getItem("agama-diary")
    return saved ? JSON.parse(saved) : []
  })

  // Tallennetaan localStorageen aina kun 'entries' muuttuu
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
        <h1 className="text-center text-agama-green text-2xl font-semibold">🦎 Parta-agama loki</h1>
        <p className="text-center text-agama-brown/90 mt-1 mb-6">Pysy mukana dinosauruksesi hyvinvoinnissa</p>
      </header>

      <main>
        <EntryForm
          key={editingEntry?.id ?? "new"}
          editingEntry={editingEntry}
          onAdd={addEntry}
          onUpdate={updateEntry}
          onCancelEdit={() => setEditingId(null)}
        />
        <hr className="my-6 border-agama-brown/20" />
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
