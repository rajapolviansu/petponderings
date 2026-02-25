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
  const [water, setWater] = useState<number | "">(editingEntry?.water || "")
  const [mood, setMood] = useState(editingEntry?.mood ?? "")
  const [weight, setWeight] = useState<number | "">(editingEntry?.weight || "")
  const [length, setLength] = useState<number | "">(editingEntry?.length || "")
  const [notes, setNotes] = useState(editingEntry?.notes ?? "")
  
  // Uudet tilat
  const [isShedding, setIsShedding] = useState(editingEntry?.isShedding ?? false)
  const [hasPooped, setHasPooped] = useState(editingEntry?.hasPooped ?? false)
  const [calciumGiven, setCalciumGiven] = useState(editingEntry?.calciumGiven ?? false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    const entry: DiaryEntry = {
      id: editingEntry?.id ?? crypto.randomUUID(),
      date,
      food,
      water: Number(water) || 0,
      weight: Number(weight) || 0,
      length: Number(length) || 0,
      mood,
      notes,
      isShedding,
      hasPooped,
      calciumGiven
    }

    if (isEditing && onUpdate) {
      onUpdate(entry)
    } else {
      onAdd(entry)
      // Resetoidaan lomake (paitsi päivämäärä)
      setFood("")
      setWater("")
      setMood("")
      setWeight("")
      setLength("")
      setNotes("")
      setIsShedding(false)
      setHasPooped(false)
      setCalciumGiven(false)
    }
  }

  return (
    <form
      className="bg-white rounded-2xl p-6 shadow-md mb-6 border border-gray-100"
      onSubmit={handleSubmit}
    >
      <h2 className="text-xl font-bold text-orange-800 mb-4">
        {isEditing ? "Muokkaa päivää" : "Mitä parta-agamalle kuuluu?"}
      </h2>

      {/* PÄIVÄMÄÄRÄ */}
      <div className="mb-4">
        <label className="block text-gray-600 text-xs uppercase font-bold mb-1 ml-1">Päivämäärä</label>
        <input
          type="date"
          value={date}
          onChange={e => setDate(e.target.value)}
          required
          className="w-full p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-orange-400 outline-none transition-all"
        />
      </div>

      {/* TERVEYS-CHECKIT (Uusi osio) */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        <label className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 cursor-pointer transition-all ${hasPooped ? 'bg-orange-100 border-orange-400' : 'bg-gray-50 border-transparent'}`}>
            <input type="checkbox" checked={hasPooped} onChange={e => setHasPooped(e.target.checked)} className="hidden" />
            <span className="text-lg">💩</span>
            <span className="text-[10px] font-bold uppercase">Kakka</span>
        </label>
        <label className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 cursor-pointer transition-all ${isShedding ? 'bg-blue-100 border-blue-400' : 'bg-gray-50 border-transparent'}`}>
            <input type="checkbox" checked={isShedding} onChange={e => setIsShedding(e.target.checked)} className="hidden" />
            <span className="text-lg">🦎</span>
            <span className="text-[10px] font-bold uppercase">Nahka</span>
        </label>
        <label className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 cursor-pointer transition-all ${calciumGiven ? 'bg-green-100 border-green-400' : 'bg-gray-50 border-transparent'}`}>
            <input type="checkbox" checked={calciumGiven} onChange={e => setCalciumGiven(e.target.checked)} className="hidden" />
            <span className="text-lg">🦴</span>
            <span className="text-[10px] font-bold uppercase">Kalsium</span>
        </label>
      </div>

      {/* RAVINTO JA MIELENTILA */}
      <div className="space-y-3 mb-4">
        <input
          placeholder="Mitä lisko söi?"
          value={food}
          onChange={e => setFood(e.target.value)}
          className="w-full p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-orange-400 outline-none"
        />
        <input
          placeholder="Mielentila (esim. utelias, veltto)"
          value={mood}
          onChange={e => setMood(e.target.value)}
          className="w-full p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-orange-400 outline-none"
        />
      </div>

      {/* NUMEERISET ARVOT */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="relative">
          <input
            type="number"
            placeholder="Paino"
            value={weight}
            onChange={e => setWeight(e.target.value === "" ? "" : Number(e.target.value))}
            className="w-full p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-orange-400 outline-none"
          />
          <span className="absolute right-3 top-3 text-gray-400 text-sm">g</span>
        </div>
        <div className="relative">
          <input
            type="number"
            placeholder="Pituus"
            value={length}
            onChange={e => setLength(e.target.value === "" ? "" : Number(e.target.value))}
            className="w-full p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-orange-400 outline-none"
          />
          <span className="absolute right-3 top-3 text-gray-400 text-sm">cm</span>
        </div>
        <div className="relative">
          <input
            type="number"
            placeholder="Vesi"
            value={water}
            onChange={e => setWater(e.target.value === "" ? "" : Number(e.target.value))}
            className="w-full p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-orange-400 outline-none"
          />
          <span className="absolute right-2 top-3 text-gray-400 text-sm">ml</span>
        </div>
      </div>

      <textarea
        placeholder="Muita havaintoja..."
        value={notes}
        onChange={e => setNotes(e.target.value)}
        className="w-full p-3 mb-4 rounded-xl border border-gray-200 focus:ring-2 focus:ring-orange-400 outline-none min-h-[100px]"
      />

      <div className="flex gap-3">
        <button
          type="submit"
          className="flex-1 bg-orange-500 hover:bg-orange-600 text-white py-3 rounded-xl font-bold shadow-lg shadow-orange-200 transition-all active:scale-95"
        >
          {isEditing ? "Päivitä tiedot" : "Tallenna päivä"}
        </button>
        {isEditing && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="px-6 bg-gray-100 hover:bg-gray-200 text-gray-600 py-3 rounded-xl font-bold transition-all"
          >
            Peruuta
          </button>
        )}
      </div>
    </form>
  )
}

export default EntryForm