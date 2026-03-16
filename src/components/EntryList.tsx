import { DiaryEntry } from "../types"
import EntryForm from "./EntryForm" // Tuodaan lomakekomponentti

interface Props {
  entries: DiaryEntry[]
  editingId: string | null
  onEdit: (id: string | null) => void // Sallitaan null peruutusta varten
  onDelete: (id: string) => void
  onUpdate: (entry: DiaryEntry) => void // Uusi prop päivitystä varten
}

const EntryList = ({ entries, editingId, onEdit, onDelete, onUpdate }: Props) => {
  if (entries.length === 0) return <p className="text-center text-gray-400 mt-10">Ei merkintöjä vielä.</p>

  // Huom: App.tsx hoitaa jo slice(0,2) tai kaikkien näyttämisen, 
  // joten tässä vain varmistetaan järjestys.
  const sortedEntries = [...entries].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

  return (
    <div className="mt-8 space-y-4">
      <h2 className="text-xl font-bold text-orange-900 px-2">Viimeaikaiset tapahtumat</h2>
      {sortedEntries.map((entry) => (
        <div key={entry.id}>
          {editingId === entry.id ? (
            /* MUOKKAUSTILA: Näytetään lomake kortin tilalla */
            <div className="bg-orange-50 rounded-3xl p-2 border-2 border-orange-200">
               <EntryForm 
                 editingEntry={entry} 
                 onUpdate={onUpdate} 
                 onAdd={() => {}} // Ei tarvita tässä
                 onCancelEdit={() => onEdit(null)} 
               />
            </div>
          ) : (
            /* NORMAALITILA: Näytetään merkinnän tiedot */
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-lg font-black text-gray-800">{new Date(entry.date).toLocaleDateString('fi-FI')}</h3>
                  <div className="flex gap-2 mt-2">
                    {entry.hasPooped && <span className="bg-orange-100 p-2 rounded-xl text-lg">💩</span>}
                    {entry.isShedding && <span className="bg-blue-100 p-2 rounded-xl text-lg">🦎</span>}
                    {entry.calciumGiven && <span className="bg-yellow-100 p-2 rounded-xl text-lg">🦴</span>}
                    {entry.is_brumating && <span className="bg-gray-100 p-2 rounded-xl text-lg">❄️</span>}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => onEdit(entry.id)} className="text-xs font-bold bg-gray-100 text-gray-500 px-3 py-2 rounded-lg hover:bg-orange-100 transition-colors">Muokkaa</button>
                  <button onClick={() => onDelete(entry.id)} className="text-xs font-bold bg-red-50 text-red-400 px-3 py-2 rounded-lg hover:bg-red-100 transition-colors">Poista</button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mt-4">
                <div className="col-span-2 border-t border-gray-50 pt-4">
                  <span className="text-[10px] font-black text-gray-400 uppercase">Ruoka & Mielentila</span>
                  <p className="text-gray-700 mt-1">{entry.food || "—"} • <span className="italic">{entry.mood || "ei merkintää"}</span></p>
                </div>
                <div>
                  <span className="text-[10px] font-black text-gray-400 uppercase">Paino</span>
                  <p className="text-lg font-bold text-orange-800">{entry.weight > 0 ? `${entry.weight} g` : "—"}</p>
                </div>
                <div>
                  <span className="text-[10px] font-black text-gray-400 uppercase">Pituus</span>
                  <p className="text-lg font-bold text-orange-800">{entry.length > 0 ? `${entry.length} cm` : "—"}</p>
                </div>
              </div>

              {entry.notes && (
                <div className="mt-4 p-3 bg-gray-50 rounded-xl text-sm text-gray-600 italic">
                  "{entry.notes}"
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
export default EntryList