import { useState } from "react"
import { DiaryEntry } from "../types"

interface Props {
  onAdd: (entry: DiaryEntry) => void
}

const EntryForm = ({ onAdd }: Props) => {
  // Asetetaan oletuspäiväksi kuluva päivä ISO-muodossa (YYYY-MM-DD), jotta se sopii input-kenttään
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [food, setFood] = useState("")
  const [water, setWater] = useState<number | "">("") // Sallitaan tyhjä kenttä aluksi
  const [mood, setMood] = useState("")
  const [weight, setWeight] = useState<number | "">("")
  const [length, setLength] = useState<number | "">("")
  const [notes, setNotes] = useState("")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    const newEntry: DiaryEntry = {
      id: crypto.randomUUID(),
      date,
      food,
      water: Number(water) || 0, // Varmistetaan että tallennetaan numero
      mood,
      weight: Number(weight) || 0,
      length: Number(length) || 0,
      notes
    }

    onAdd(newEntry)

    // Resetoidaan lomake, mutta pidetään päivämäärä samana
    setFood("")
    setWater("")
    setMood("")
    setWeight("")
    setLength("")
    setNotes("")
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <h2>Lisää merkintä</h2>

      <div className="form-group">
        <label>Päivämäärä</label>
        <input type="date" value={date} onChange={e => setDate(e.target.value)} required />
      </div>

      <input placeholder="Ruoka (esim. 3 sirkkaa)" value={food} onChange={e => setFood(e.target.value)} />
      
      <div className="grid-row">
        <input type="number" placeholder="Vesi (ml)" value={water} onChange={e => setWater(e.target.value === "" ? "" : Number(e.target.value))} />
        <input type="number" placeholder="Paino (g)" value={weight} onChange={e => setWeight(e.target.value === "" ? "" : Number(e.target.value))} />
        <input type="number" placeholder="Pituus (cm)" value={length} onChange={e => setLength(e.target.value === "" ? "" : Number(e.target.value))} />
      </div>

      <input placeholder="Mielentila" value={mood} onChange={e => setMood(e.target.value)} />
      <textarea placeholder="Muistiinpanot..." value={notes} onChange={e => setNotes(e.target.value)} />

      <button type="submit">Tallenna merkintä</button>
    </form>
  )
}

export default EntryForm
