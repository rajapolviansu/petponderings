import { useState } from "react"
import { DiaryEntry } from "../types"

interface Props {
  onAdd: (entry: DiaryEntry) => void
}

const EntryForm = ({ onAdd }: Props) => {
  const [food, setFood] = useState("")
  const [water, setWater] = useState(0)
  const [mood, setMood] = useState("")
  const [weight, setWeight] = useState(0)
  const [length, setLength] = useState(0)
  const [notes, setNotes] = useState("")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    const newEntry: DiaryEntry = {
      id: crypto.randomUUID(),
      date: new Date().toLocaleDateString(),
      food,
      water,
      mood,
      weight,
      length,
      notes
    }

    onAdd(newEntry)

    setFood("")
    setWater(0)
    setMood("")
    setWeight(0)
    setLength(0)
    setNotes("")
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <h2>Uusi merkintä</h2>

      <input placeholder="Ruoka" value={food} onChange={e => setFood(e.target.value)} />
      <input type="number" placeholder="Vesi (ml)" value={water} onChange={e => setWater(Number(e.target.value))} />
      <input placeholder="Mielentila" value={mood} onChange={e => setMood(e.target.value)} />
      <input type="number" placeholder="Paino (g)" value={weight} onChange={e => setWeight(Number(e.target.value))} />
      <input type="number" placeholder="Pituus (cm)" value={length} onChange={e => setLength(Number(e.target.value))} />
      <textarea placeholder="Muistiinpanot" value={notes} onChange={e => setNotes(e.target.value)} />

      <button type="submit">Tallenna</button>
    </form>
  )
}

export default EntryForm
