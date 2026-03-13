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
  
  const [isShedding, setIsShedding] = useState(editingEntry?.isShedding ?? false)
  const [hasPooped, setHasPooped] = useState(editingEntry?.hasPooped ?? false)
  const [calciumGiven, setCalciumGiven] = useState(editingEntry?.calciumGiven ?? false)
  // UUSI TILA: Talvilepo
  const [isBrumating, setIsBrumating] = useState(editingEntry?.is_brumating ?? false)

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
      calciumGiven,
      is_brumating: isBrumating // Lisätty objektiin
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
      setIsShedding(false)
      setHasPooped(false)
      setCalciumGiven(false)
      setIsBrumating(false) // Nollaus
    }
  }

  const inputStyle = "w-full p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-orange-400 outline-none transition-all text-gray-800 bg-white"
  const labelStyle = "block text-[10px] font-bold text-gray-500 ml-1 mb-1 uppercase tracking-wider"

  return (
    <form
      className="bg-white rounded-2xl p-6 shadow-md mb-6 border border-gray-100"
      onSubmit={handleSubmit}
    >
      <h2 className="text-xl font-bold text-orange-800 mb-4 text-center">
        {isEditing ? "Muokkaa merkintää" : "Mitä parta-agamalle kuuluu?"}
      </h2>

      {/* PÄIVÄMÄÄRÄ */}
      <div className="mb-4">
        <label className={labelStyle}>Päivämäärä</label>
        <input
          type="date"
          value={date}
          onChange={e => setDate(e.target.value)}
          required
          className={inputStyle}
        />
      </div>

      {/* TERVEYS-CHECKIT - Nyt 4 saraketta, jotta talvilepo mahtuu */}
      <div className="grid grid-cols-4 gap-2 mb-6">
        <label className={`flex flex-col items-center justify-center p-2 rounded-xl border-2 cursor-pointer transition-all ${hasPooped ? 'bg-orange-50 border-orange-400 shadow-inner' : 'bg-gray-50 border-transparent text-gray-400 opacity-60'}`}>
            <input type="checkbox" checked={hasPooped} onChange={e => setHasPooped(e.target.checked)} className="hidden" />
            <span className="text-lg mb-1">💩</span>
            <span className="text-[8px] font-black uppercase text-center">Kakka</span>
        </label>
        <label className={`flex flex-col items-center justify-center p-2 rounded-xl border-2 cursor-pointer transition-all ${isShedding ? 'bg-blue-50 border-blue-400 shadow-inner' : 'bg-gray-50 border-transparent text-gray-400 opacity-60'}`}>
            <input type="checkbox" checked={isShedding} onChange={e => setIsShedding(e.target.checked)} className="hidden" />
            <span className="text-lg mb-1">🦎</span>
            <span className="text-[8px] font-black uppercase text-center">Nahka</span>
        </label>
        <label className={`flex flex-col items-center justify-center p-2 rounded-xl border-2 cursor-pointer transition-all ${calciumGiven ? 'bg-yellow-50 border-yellow-400 shadow-inner' : 'bg-gray-50 border-transparent text-gray-400 opacity-60'}`}>
            <input type="checkbox" checked={calciumGiven} onChange={e => setCalciumGiven(e.target.checked)} className="hidden" />
            <span className="text-lg mb-1">🦴</span>
            <span className="text-[8px] font-black uppercase text-center">Kalsium</span>
        </label>
        {/* UUSI PAINIKE: Talvilepo */}
        <label className={`flex flex-col items-center justify-center p-2 rounded-xl border-2 cursor-pointer transition-all ${isBrumating ? 'bg-indigo-50 border-indigo-400 shadow-inner' : 'bg-gray-50 border-transparent text-gray-400 opacity-60'}`}>
            <input type="checkbox" checked={isBrumating} onChange={e => setIsBrumating(e.target.checked)} className="hidden" />
            <span className="text-lg mb-1">❄️</span>
            <span className="text-[8px] font-black uppercase text-center">Lepo</span>
        </label>
      </div>

      {/* RAVINTO JA MIELENTILA */}
      <div className="mb-4 space-y-4">
        <div>
          <label className={labelStyle}>Ravinto</label>
          <input
            value={food}
            placeholder={isBrumating ? "Ei syönyt (talvilepo)" : "Esim. sirkkoja"}
            onChange={e => setFood(e.target.value)}
            className={inputStyle}
          />
        </div>
        <div>
          <label className={labelStyle}>Mielentila</label>
          <input
            value={mood}
            placeholder={isBrumating ? "Unelias / Nukkuu" : "Aktiivinen"}
            onChange={e => setMood(e.target.value)}
            className={inputStyle}
          />
        </div>
      </div>

      {/* NUMEERISET ARVOT */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        <div>
          <label className={labelStyle}>Paino (g)</label>
          <input
            type="number"
            value={weight}
            onChange={e => setWeight(e.target.value === "" ? "" : Number(e.target.value))}
            className={inputStyle}
          />
        </div>
        <div>
          <label className={labelStyle}>Pituus (cm)</label>
          <input
            type="number"
            value={length}
            onChange={e => setLength(e.target.value === "" ? "" : Number(e.target.value))}
            className={inputStyle}
          />
        </div>
        <div>
          <label className={labelStyle}>Vesi (ml)</label>
          <input
            type="number"
            value={water}
            onChange={e => setWater(e.target.value === "" ? "" : Number(e.target.value))}
            className={inputStyle}
          />
        </div>
      </div>

      {/* MUISTIINPANOT */}
      <div className="mb-6">
        <label className={labelStyle}>Muita havaintoja</label>
        <textarea
          value={notes}
          onChange={e => setNotes(e.target.value)}
          className={`${inputStyle} min-h-[100px] resize-none`}
        />
      </div>

      {/* PAINIKKEET */}
      <div className="flex flex-col gap-2">
        <button
          type="submit"
          className="w-full bg-orange-500 hover:bg-orange-600 text-white py-4 rounded-xl font-bold text-lg shadow-lg shadow-orange-100 transition-all active:scale-95"
        >
          {isEditing ? "Tallenna muutokset" : "Tallenna päivä"}
        </button>
        {isEditing && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="w-full bg-gray-100 hover:bg-gray-200 text-gray-500 py-3 rounded-xl font-bold transition-all"
          >
            Peruuta muokkaus
          </button>
        )}
      </div>
    </form>
  )
}

export default EntryForm