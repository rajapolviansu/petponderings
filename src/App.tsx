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

  const addEntry = (entry: DiaryEntry) => {
    setEntries((prev) => [entry, ...prev])
  }

  const deleteEntry = (id: string) => {
    if (window.confirm("Haluatko varmasti poistaa tämän merkinnän?")) {
      setEntries((prev) => prev.filter((entry) => entry.id !== id))
    }
  }

  return (
    <div className="mx-auto max-w-[800px] p-8">
      <header>
        <h1 className="text-center text-agama-green text-2xl font-semibold">🦎 Parta-agaman päiväkirja</h1>
        <p className="text-center text-agama-brown/90 mt-1">Seuraa lemmikkisi kasvua ja vointia</p>
      </header>

      <main>
        <EntryForm onAdd={addEntry} />
        <hr className="my-6 border-agama-brown/20" />
        <EntryList entries={entries} onDelete={deleteEntry} />
      </main>
    </div>
  )
}

export default App
