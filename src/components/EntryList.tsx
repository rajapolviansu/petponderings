import { DiaryEntry } from "../types"

interface Props {
  entries: DiaryEntry[]
  onDelete: (id: string) => void
}

const EntryList = ({ entries, onDelete }: Props) => {
  // Jos merkintöjä ei ole, näytetään ystävällinen viesti
  if (entries.length === 0) {
    return (
      <div className="empty-state">
        <p>Ei vielä merkintöjä. Lisää uusi päiväkirjamerkintä ylhäältä! ✨</p>
      </div>
    )
  }

  return (
    <div className="entry-list">
      <h2>Aiemmat merkinnät</h2>
      {entries.map((entry) => (
        <div key={entry.id} className="card entry-card">
          <div className="card-header">
            <h3>📅 {entry.date}</h3>
            <button 
              onClick={() => onDelete(entry.id)} 
              className="delete-btn"
              title="Poista merkintä"
            >
              Poista
            </button>
          </div>

          <div className="card-grid">
            <p><strong>Ruoka:</strong> {entry.food || "-"}</p>
            <p><strong>Vesi:</strong> {entry.water} ml</p>
            <p><strong>Mielentila:</strong> {entry.mood || "-"}</p>
            <p><strong>Paino:</strong> {entry.weight} g</p>
            <p><strong>Pituus:</strong> {entry.length} cm</p>
          </div>

          {entry.notes && (
            <div className="card-notes">
              <strong>Muistiinpanot:</strong>
              <p>{entry.notes}</p>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export default EntryList
