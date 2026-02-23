import { useEffect, useState } from "react"
import { DiaryEntry } from "./types"
import EntryForm from "./components/EntryForm"
import EntryList from "./components/EntryList"
import "./styles.css"

function App() {
  const [entries, setEntries] = useState<DiaryEntry[]>([])

  useEffect(() => {
    const saved = localStorage.getItem("agama-diary")
    if (saved) {
      setEntries(JSON.parse(saved))
    }
  }, [])

  useEffect(() => {
    localStorage.setItem("agama-diary", JSON.stringify(entries))
  }, [entries])

  const addEntry = (entry: DiaryEntry) => {
    setEntries((prev) => [entry, ...prev])
  }

  return (
    <div className="container">
      <h1>🦎 Parta-agaman päiväkirja</h1>
      <EntryForm onAdd={addEntry} />
      <EntryList entries={entries} />
    </div>
  )
}

export default App
