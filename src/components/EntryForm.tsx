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
    <form
      className="bg-agama-card rounded-2xl p-6 shadow-[0_4px_12px_rgba(0,0,0,0.08)] mb-6"
      onSubmit={handleSubmit}
    >
      <h2 className="text-lg font-semibold text-agama-brown mb-4">Lisää merkintä</h2>

      <div className="mb-4">
        <label className="block text-agama-brown text-sm font-medium mb-1">Päivämäärä</label>
        <input
          type="date"
          value={date}
          onChange={e => setDate(e.target.value)}
          required
          className="w-full py-2.5 px-3 mb-3 rounded-lg border border-gray-300 text-base text-agama-brown focus:border-agama-orange focus:outline-none focus:ring-1 focus:ring-agama-orange"
        />
      </div>

      <input
        placeholder="Ruoka (esim. 3 sirkkaa)"
        value={food}
        onChange={e => setFood(e.target.value)}
        className="w-full py-2.5 px-3 mb-3 rounded-lg border border-gray-300 text-base text-agama-brown focus:border-agama-orange focus:outline-none focus:ring-1 focus:ring-agama-orange"
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
        <input
          type="number"
          placeholder="Vesi (ml)"
          value={water}
          onChange={e => setWater(e.target.value === "" ? "" : Number(e.target.value))}
          className="w-full py-2.5 px-3 rounded-lg border border-gray-300 text-base text-agama-brown focus:border-agama-orange focus:outline-none focus:ring-1 focus:ring-agama-orange"
        />
        <input
          type="number"
          placeholder="Paino (g)"
          value={weight}
          onChange={e => setWeight(e.target.value === "" ? "" : Number(e.target.value))}
          className="w-full py-2.5 px-3 rounded-lg border border-gray-300 text-base text-agama-brown focus:border-agama-orange focus:outline-none focus:ring-1 focus:ring-agama-orange"
        />
        <input
          type="number"
          placeholder="Pituus (cm)"
          value={length}
          onChange={e => setLength(e.target.value === "" ? "" : Number(e.target.value))}
          className="w-full py-2.5 px-3 rounded-lg border border-gray-300 text-base text-agama-brown focus:border-agama-orange focus:outline-none focus:ring-1 focus:ring-agama-orange"
        />
      </div>

      <input
        placeholder="Mielentila"
        value={mood}
        onChange={e => setMood(e.target.value)}
        className="w-full py-2.5 px-3 mb-3 rounded-lg border border-gray-300 text-base text-agama-brown focus:border-agama-orange focus:outline-none focus:ring-1 focus:ring-agama-orange"
      />
      <textarea
        placeholder="Muistiinpanot..."
        value={notes}
        onChange={e => setNotes(e.target.value)}
        className="w-full py-2.5 px-3 mb-4 rounded-lg border border-gray-300 text-base text-agama-brown focus:border-agama-orange focus:outline-none focus:ring-1 focus:ring-agama-orange resize-y min-h-[80px]"
      />

      <button
        type="submit"
        className="bg-agama-orange hover:bg-agama-orange-hover text-white py-2.5 px-5 rounded-lg font-bold cursor-pointer transition-colors duration-200"
      >
        Tallenna merkintä
      </button>
    </form>
  )
}

export default EntryForm
