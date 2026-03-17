import { DiaryEntry } from "../types"

const Stats = ({ entries }: { entries: DiaryEntry[] }) => {
  if (entries.length === 0) return null

  const now = new Date()
  
  // Etsitään viimeisin merkintä, jossa on paino (paino on suurempi kuin 0)
  const lastWeightEntry = entries.find(e => e.weight && e.weight > 0)
  
  const lastPoopEntry = entries.find(e => e.hasPooped)
  const lastBrumationEntry = entries.find(e => e.is_brumating)
  
  const lastPoopDate = lastPoopEntry ? new Date(lastPoopEntry.date).getTime() : 0
  const lastBrumationDate = lastBrumationEntry ? new Date(lastBrumationEntry.date).getTime() : 0
  
  // Jos viimeisin lepo-merkintä on uudempi kuin viimeisin uloste, oletetaan brumaatio
  const isBrumating = lastBrumationDate > lastPoopDate

  const daysSince = lastPoopEntry 
    ? Math.floor((now.getTime() - new Date(lastPoopEntry.date).getTime()) / (1000 * 60 * 60 * 24))
    : 0

  return (
    <div className="grid grid-cols-2 gap-4">
      {/* ULOKORTTI (Uloste) */}
      <div className="bg-white p-6 rounded-[2rem] shadow-sm border border-stone-100 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-2 opacity-10 text-4xl font-black text-orange-900">💩</div>
        <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">Suolisto</span>
        <div className="mt-2 flex items-baseline gap-1">
          <span className={`text-4xl font-black ${isBrumating ? 'text-indigo-400' : daysSince > 6 ? 'text-red-500' : 'text-stone-800'}`}>
            {isBrumating ? "Zzz" : daysSince}
          </span>
          {!isBrumating && <span className="text-xs font-bold text-stone-400">pv</span>}
        </div>
        <p className="text-[10px] font-bold text-stone-400 mt-1 uppercase">
          {isBrumating ? "Brumaatiossa" : "Viime ulosteesta"}
        </p>
      </div>

      {/* PAINOKORTTI - Nyt hakee aina viimeisimmän tallennetun painon */}
      <div className="bg-white p-6 rounded-[2rem] shadow-sm border border-stone-100 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-2 opacity-10 text-4xl font-black text-orange-900">🦎</div>
        <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">Paino</span>
        <div className="mt-2 flex items-baseline gap-1">
          <span className="text-4xl font-black text-stone-800">
            {lastWeightEntry?.weight || "—"}
          </span>
          {lastWeightEntry?.weight && <span className="text-xs font-bold text-stone-400">g</span>}
        </div>
        <p className="text-[10px] font-bold text-stone-400 mt-1 uppercase text-ellipsis overflow-hidden">
          {lastWeightEntry ? `${new Date(lastWeightEntry.date).toLocaleDateString('fi-FI')}` : "Ei mittauksia"}
        </p>
      </div>
    </div>
  )
}

export default Stats