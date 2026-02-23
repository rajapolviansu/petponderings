import { DiaryEntry } from "../types"

interface Props {
  entries: DiaryEntry[]
}

const EntryList = ({ entries }: Props) => {
  return (
    <div className="entry-list">
      {entries.map(entry => (
        <div key={entry.id} className="card">
          <h3>{entry.date}</h3>
          <p><strong>Ruoka:</strong> {entry.food}</p>
          <p><strong>Vesi:</strong> {entry.water} ml</p>
          <p><strong>Mielentila:</strong> {entry.mood}</p>
          <p><strong>Paino:</strong> {entry.weight} g</p>
          <p><strong>Pituus:</strong> {entry.length} cm</p>
          <p><strong>Muistiinpanot:</strong> {entry.notes}</p>
        </div>
      ))}
    </div>
  )
}

export default EntryList
