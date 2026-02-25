import { DiaryEntry } from "../types"

interface Props {
  entries: DiaryEntry[]
  editingId: string | null
  onEdit: (id: string) => void
  onDelete: (id: string) => void
}

const EntryList = ({ entries, editingId, onEdit, onDelete }: Props) => {
  if (entries.length === 0) {
    return (
      <div className="mt-8 rounded-2xl bg-white p-8 text-center shadow-sm border border-gray-100">
        <p className="text-gray-500">Ei vielä merkintöjä. Lisää uusi päiväkirjamerkintä ylhäältä! ✨</p>
      </div>
    )
  }

  // Järjestetään merkinnät uusimmasta vanhimpaan
  const sortedEntries = [...entries].sort((a, b) => 
    new Date(b.date).getTime() - new Date(a.date).getTime()
  )

  return (
    <div className="mt-8">
      <h2 className="text-xl font-bold text-orange-900 mb-6 px-1">Viimeaikaiset tapahtumat</h2>
      
      <div className="space-y-4">
        {sortedEntries.map((entry) => (
          <div
            key={entry.id}
            className={`bg-white rounded-2xl p-5 shadow-sm border-2 transition-all ${
              editingId === entry.id ? "border-orange-400 ring-2 ring-orange-100" : "border-transparent"
            }`}
          >
            {/* YLÄRIVI: Päivämäärä ja Iconit */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <h3 className="text-lg font-bold text-gray-800">
                  {new Date(entry.date).toLocaleDateString('fi-FI')}
                </h3>
                {/* Visualiset pika-indikaattorit */}
                <div className="flex gap-1">
                  {entry.hasPooped && <span title="Kakka" className="bg-orange-100 p-1.5 rounded-lg text-sm">💩</span>}
                  {entry.isShedding && <span title="Nahanluonti" className="bg-blue-100 p-1.5 rounded-lg text-sm">🦎</span>}
                  {entry.calciumGiven && <span title="Kalsium" className="bg-yellow-100 p-1.5 rounded-lg text-sm">🦴</span>}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => onEdit(entry.id)}
                  className="p-2 px-4 text-sm font-bold bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-xl transition-colors"
                >
                  Muokkaa
                </button>
                <button
                  onClick={() => onDelete(entry.id)}
                  className="p-2 px-4 text-sm font-bold bg-red-50 hover:bg-red-100 text-red-500 rounded-xl transition-colors"
                >
                  Poista
                </button>
              </div>
            </div>

            {/* TIEDOT GRIDISSÄ */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-3 gap-x-4 text-sm border-t border-gray-50 pt-4">
              <div>
                <span className="block text-[10px] font-bold text-gray-400 uppercase">Ruoka</span>
                <span className="text-gray-700 font-medium">{entry.food || "—"}</span>
              </div>
              <div>
                <span className="block text-[10px] font-bold text-gray-400 uppercase">Mielentila</span>
                <span className="text-gray-700 font-medium">{entry.mood || "—"}</span>
              </div>
              <div>
                <span className="block text-[10px] font-bold text-gray-400 uppercase">Paino</span>
                <span className="text-gray-700 font-medium">{entry.weight > 0 ? `${entry.weight} g` : "—"}</span>
              </div>
              <div>
                <span className="block text-[10px] font-bold text-gray-400 uppercase">Pituus</span>
                <span className="text-gray-700 font-medium">{entry.length > 0 ? `${entry.length} cm` : "—"}</span>
              </div>
              <div>
                <span className="block text-[10px] font-bold text-gray-400 uppercase">Vesi</span>
                <span className="text-gray-700 font-medium">{entry.water > 0 ? `${entry.water} ml` : "—"}</span>
              </div>
            </div>

            {/* MUISTIINPANOT */}
            {entry.notes && (
              <div className="mt-4 p-3 bg-gray-50 rounded-xl border-l-4 border-orange-200">
                <p className="text-sm text-gray-600 italic">"{entry.notes}"</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

export default EntryList