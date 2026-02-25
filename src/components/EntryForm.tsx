import { useState } from "react"
import { DiaryEntry } from "../types"

interface Props {
  editingEntry?: DiaryEntry | null
  onAdd: (entry: DiaryEntry) => void
  onUpdate?: (entry: DiaryEntry) => void
  onCancelEdit?: () => void
}

const defaultDate = () => new Date().toISOString().split("T")[0]

const EntryForm = ({ editingEntry, onAdd, onUpdate, onCancelEdit }: Props) => {
  const isEditing = Boolean(editingEntry)

  const [date, setDate] = useState(editingEntry?.date ?? defaultDate())
  const [food, setFood] = useState(editingEntry?.food ?? "")
  const [water, setWater] = useState<number | "">(
    editingEntry != null && editingEntry.water > 0 ? editingEntry.water : ""
  )
  const [mood, setMood] = useState(editingEntry?.mood ?? "")
  const [weight, setWeight] = useState<number | "">(
    editingEntry != null && editingEntry.weight > 0 ? editingEntry.weight : ""
  )
  const [length, setLength] = useState<number | "">(
    editingEntry != null && editingEntry.length > 0 ? editingEntry.length : ""
  )
  const [notes, setNotes] = useState(editingEntry?.notes ?? "")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    const entry: DiaryEntry = {
      id: editingEntry?.id ?? crypto.randomUUID(),
      date,
      food,
      water: Number(water) || 0,
      mood,
      weight: Number(weight) || 0,
      length: Number(length) || 0,
      notes
    }

    if (isEditing && onUpdate) {
      onUpdate(entry)
    } else {
      onAdd(entry)
      setFood("")
      setWater("")
      setMood("")
      setWeight("")
      setLength("")
      setNotes("")
    }
  }

  return (
    <form
      className="bg-agama-card rounded-2xl p-6 shadow-[0_4px_12px_rgba(0,0,0,0.08)] mb-6"
      onSubmit={handleSubmit}
    >
      <h2 className="text-lg font-semibold text-agama-brown mb-4">
        {isEditing ? "Muokkaa merkintää" : "Lisää merkintä"}
      </h2>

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
        placeholder="Aktiivisuus"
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

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          className="bg-agama-orange hover:bg-agama-orange-hover text-white py-2.5 px-5 rounded-lg font-bold cursor-pointer transition-colors duration-200"
        >
          {isEditing ? "Tallenna muutokset" : "Tallenna merkintä"}
        </button>
        {isEditing && onCancelEdit && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="bg-gray-200 hover:bg-gray-300 text-agama-brown py-2.5 px-5 rounded-lg font-bold cursor-pointer transition-colors duration-200"
          >
            Peruuta
          </button>
        )}
      </div>
    </form>
  )
}

export default EntryForm
