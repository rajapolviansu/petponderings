import { DiaryEntry } from "../types"

interface Props {
  entries: DiaryEntry[]
  editingId: string | null
  onEdit: (id: string) => void
  onDelete: (id: string) => void
}

const EntryList = ({ entries, editingId, onEdit, onDelete }: Props) => {
  // Jos merkintöjä ei ole, näytetään ystävällinen viesti
  if (entries.length === 0) {
    return (
      <div className="mt-8 rounded-2xl bg-agama-card p-8 text-center shadow-[0_4px_12px_rgba(0,0,0,0.08)]">
        <p className="text-agama-brown">Ei vielä merkintöjä. Lisää uusi päiväkirjamerkintä ylhäältä! ✨</p>
      </div>
    )
  }

  return (
    <div className="mt-8">
      <h2 className="text-lg font-semibold text-agama-brown mb-4">Aiemmat merkinnät</h2>
      {entries.map((entry) => (
        <div
          key={entry.id}
          className="bg-agama-card rounded-2xl p-6 shadow-[0_4px_12px_rgba(0,0,0,0.08)] mb-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-agama-green font-medium">📅 {entry.date}</h3>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onEdit(entry.id)}
                title="Muokkaa merkintää"
                className="bg-gray-200 hover:bg-gray-300 text-agama-brown py-2 px-4 rounded-lg font-bold text-sm cursor-pointer transition-colors duration-200"
                aria-pressed={editingId === entry.id}
              >
                Muokkaa
              </button>
              <button
                type="button"
                onClick={() => onDelete(entry.id)}
                title="Poista merkintä"
                className="bg-agama-orange hover:bg-agama-orange-hover text-white py-2 px-4 rounded-lg font-bold text-sm cursor-pointer transition-colors duration-200"
              >
                Poista
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-agama-brown">
            <p><strong>Ruoka:</strong> {entry.food || "-"}</p>
            <p><strong>Vesi:</strong> {entry.water} ml</p>
            <p><strong>Mielentila:</strong> {entry.mood || "-"}</p>
            <p><strong>Paino:</strong> {entry.weight} g</p>
            <p><strong>Pituus:</strong> {entry.length} cm</p>
          </div>

          {entry.notes && (
            <div className="mt-4 pt-4 border-t border-gray-200">
              <strong className="text-agama-brown">Muistiinpanot:</strong>
              <p className="mt-1 text-agama-brown/90">{entry.notes}</p>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export default EntryList
