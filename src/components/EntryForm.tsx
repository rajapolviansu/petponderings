import { useState } from "react"
import { DiaryEntry } from "../types"

interface Props {
  onAdd?: (entry: DiaryEntry) => void
  onUpdate?: (entry: DiaryEntry) => void
  editingEntry?: DiaryEntry | null
  onCancelEdit?: () => void
}

const EntryForm = ({ onAdd, onUpdate, editingEntry, onCancelEdit }: Props) => {
  const [formData, setFormData] = useState<Partial<DiaryEntry>>(
    editingEntry || {
      date: new Date().toISOString().split('T')[0],
      food: "",
      hasPooped: false,
      isShedding: false,
      calciumGiven: false,
      is_brumating: false,
      weight: 0,
      length: 0,
      notes: "",
      mood: "Aktiivinen"
    }
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (editingEntry && onUpdate) {
      onUpdate(formData as DiaryEntry)
    } else if (onAdd) {
      onAdd({ ...formData, id: crypto.randomUUID() } as DiaryEntry)
      setFormData({ ...formData, food: "", notes: "", hasPooped: false }) // Resetoi osa kentistä
    }
  }

  const ToggleBox = ({ label, icon, field, color }: { label: string, icon: string, field: keyof DiaryEntry, color: string }) => (
    <button
      type="button"
      onClick={() => setFormData({ ...formData, [field]: !formData[field] })}
      className={`flex flex-col items-center justify-center p-4 rounded-[2rem] border-2 transition-all duration-300 ${
        formData[field] 
        ? `${color} border-transparent shadow-lg scale-105` 
        : "bg-white border-stone-100 text-stone-400 opacity-60"
      }`}
    >
      <span className="text-2xl mb-1">{icon}</span>
      <span className="text-[10px] font-black uppercase tracking-tighter">{label}</span>
    </button>
  )

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-4 gap-3">
        <ToggleBox label="Kakattu" icon="💩" field="hasPooped" color="bg-orange-500 text-white" />
        <ToggleBox label="Nahka" icon="🦎" field="isShedding" color="bg-blue-500 text-white" />
        <ToggleBox label="Kalsium" icon="🦴" field="calciumGiven" color="bg-yellow-400 text-stone-800" />
        <ToggleBox label="Lepo" icon="❄️" field="is_brumating" color="bg-indigo-500 text-white" />
      </div>

      <div className="space-y-4">
        <div>
          <label className="text-[10px] font-black text-stone-400 uppercase ml-2">Päivämäärä</label>
          <input 
            type="date" 
            value={formData.date}
            onChange={(e) => setFormData({...formData, date: e.target.value})}
            className="w-full bg-stone-50 border-none rounded-2xl p-4 text-stone-800 font-bold focus:ring-2 focus:ring-orange-200 transition-all"
          />
        </div>

        <input 
          placeholder="Mitä se söi?" 
          value={formData.food}
          onChange={(e) => setFormData({...formData, food: e.target.value})}
          className="w-full bg-stone-50 border-none rounded-2xl p-4 placeholder:text-stone-300 focus:ring-2 focus:ring-orange-200 transition-all"
        />

        <div className="grid grid-cols-2 gap-4">
          <input 
            type="number" placeholder="Paino (g)" 
            onChange={(e) => setFormData({...formData, weight: Number(e.target.value)})}
            className="bg-stone-50 border-none rounded-2xl p-4 focus:ring-2 focus:ring-orange-200 transition-all"
          />
          <input 
            type="number" placeholder="Pituus (cm)" 
            onChange={(e) => setFormData({...formData, length: Number(e.target.value)})}
            className="bg-stone-50 border-none rounded-2xl p-4 focus:ring-2 focus:ring-orange-200 transition-all"
          />
        </div>

        <textarea 
          placeholder="Muita havaintoja..." 
          value={formData.notes}
          onChange={(e) => setFormData({...formData, notes: e.target.value})}
          className="w-full bg-stone-50 border-none rounded-2xl p-4 h-24 placeholder:text-stone-300 focus:ring-2 focus:ring-orange-200 transition-all"
        />
      </div>

      <div className="flex flex-col gap-2">
        <button type="submit" className="w-full bg-orange-600 text-white font-black py-4 rounded-3xl shadow-xl shadow-orange-200 hover:bg-orange-700 active:scale-[0.98] transition-all">
          {editingEntry ? "Tallenna muutokset" : "Tallenna päivä"}
        </button>
        {onCancelEdit && (
          <button type="button" onClick={onCancelEdit} className="text-stone-400 text-xs font-bold py-2">
            Peruuta muokkaus
          </button>
        )}
      </div>
    </form>
  )
}
export default EntryForm