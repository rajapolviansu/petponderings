import { useEffect, useState } from "react"
import { DiaryEntry } from "./types"
import EntryForm from "./components/EntryForm"
import EntryList from "./components/EntryList"
import "./styles.css"

function App() {
  // Ladataan tiedot suoraan alkutilaan, niin vältetään useEffect-kikkailu ladatessa
  const [entries, setEntries] = useState<DiaryEntry[]>(() => {
    const saved = localStorage.getItem("agama-diary")
    return saved ? JSON.parse(saved) : []
  })

  // Tallennetaan aina kun entries-muuttuja muuttuu
  useEffect(() => {
    localStorage.setItem("agama-diary", JSON.stringify(entries))
  }, [entries])

  const addEntry = (entry: DiaryEntry) => {
    setEntries((prev) => [entry, ...prev])
  }

  return (
    <div className="container">
      <h1>🦎 Parta-agaman päiväkirja</h1>
      <p>Seuraa lemmikkisi vointia ja kasvua.</p>
      <EntryForm onAdd={addEntry} />
      <EntryList entries={entries} />
    </div>
  )
}

export default App
