import { DiaryEntry } from "../types"
import EntryForm from "./EntryForm"

const EntryList = ({ entries, editingId, onEdit, onDelete, onUpdate }: any) => {
  return (
    <div className="space-y-6">
      {entries.map((entry: DiaryEntry) => (
        <div key={entry.id} className="group transition-all">
          {editingId === entry.id ? (
            <div className="bg-white rounded-[2.5rem] p-6 shadow-2xl border-2 border-orange-200">
              <EntryForm editingEntry={entry} onUpdate={onUpdate} onCancelEdit={() => onEdit(null)} />
            </div>
          ) : (
            <div className="bg-white rounded-[2.5rem] p-6 shadow-sm border border-stone-100 hover:shadow-md transition-all">
              <div className="flex justify-between items-center mb-4">
                <h4 className="font-black text-stone-900 text-lg">
                  {new Date(entry.date).toLocaleDateString('fi-FI', { day: 'numeric', month: 'long' })}
                </h4>
                <div className="flex gap-2">
                  <button onClick={() => onEdit(entry.id)} className="w-8 h-8 flex items-center justify-center bg-stone-50 text-stone-400 rounded-full hover:bg-orange-50 hover:text-orange-500 transition-all">✎</button>
                  <button onClick={() => onDelete(entry.id)} className="w-8 h-8 flex items-center justify-center bg-stone-50 text-stone-400 rounded-full hover:bg-red-50 hover:text-red-500 transition-all">×</button>
                </div>
              </div>

              <div className="flex gap-2 mb-4">
                {entry.hasPooped && <span className="bg-orange-50 text-orange-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">💩 Kakka</span>}
                {entry.calciumGiven && <span className="bg-yellow-50 text-yellow-700 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">🦴 Kalsium</span>}
                {entry.is_brumating && <span className="bg-indigo-50 text-indigo-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">❄️ Lepo</span>}
              </div>

              <div className="space-y-1">
                <p className="text-stone-700 font-medium">{entry.food || "Ei ruokailua"}</p>
                {entry.notes && <p className="text-stone-400 text-sm italic">"{entry.notes}"</p>}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
export default EntryList