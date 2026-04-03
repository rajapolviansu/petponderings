import { DiaryEntry } from "../types"

const Stats = ({ entries }: { entries: DiaryEntry[] }) => {
  if (entries.length === 0) return null

  const now = new Date()
  const toTimestamp = (dateValue: string) => new Date(dateValue).getTime()
  
  const weightEntries = [...entries]
    .filter((entry) => Number(entry.weight) > 0)
    .sort((a, b) => toTimestamp(a.date) - toTimestamp(b.date))

  const lastWeightEntry = weightEntries[weightEntries.length - 1]
  const firstWeightEntry = weightEntries[0]
  
  const lastPoopEntry = entries.find(e => e.hasPooped)
  const lastBrumationEntry = entries.find(e => e.is_brumating)
  
  const lastPoopDate = lastPoopEntry ? toTimestamp(lastPoopEntry.date) : 0
  const lastBrumationDate = lastBrumationEntry ? toTimestamp(lastBrumationEntry.date) : 0
  
  // Jos viimeisin lepo-merkintä on uudempi kuin viimeisin uloste, oletetaan brumaatio
  const isBrumating = lastBrumationDate > lastPoopDate

  const daysSince = lastPoopEntry 
    ? Math.floor((now.getTime() - toTimestamp(lastPoopEntry.date)) / (1000 * 60 * 60 * 24))
    : 0

  const chartWidth = 240
  const chartHeight = 80
  const chartPadding = 8
  const weights = weightEntries.map((entry) => Number(entry.weight))
  const minWeight = weights.length > 0 ? Math.min(...weights) : 0
  const maxWeight = weights.length > 0 ? Math.max(...weights) : 0
  const weightRange = maxWeight - minWeight
  const safeRange = weightRange === 0 ? 1 : weightRange
  const xStep = weightEntries.length > 1
    ? (chartWidth - chartPadding * 2) / (weightEntries.length - 1)
    : 0

  const chartPoints = weightEntries.map((entry, index) => {
    const value = Number(entry.weight)
    const normalized = (value - minWeight) / safeRange
    const x = chartPadding + index * xStep
    const y = chartHeight - chartPadding - normalized * (chartHeight - chartPadding * 2)
    return `${x},${y}`
  }).join(" ")

  return (
    <div className="grid grid-cols-2 gap-4">
      {/* PAINOKORTTI -> painokäyrä */}
      <div className="bg-white p-6 rounded-[2rem] shadow-sm border border-stone-100 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-2 opacity-10 text-4xl font-black text-orange-900">📈</div>
        <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">Painokäyrä</span>

        <div className="mt-3 rounded-2xl border border-stone-100 bg-stone-50/70 px-2 py-3">
          {weightEntries.length >= 2 ? (
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="h-[72px] w-full"
              role="img"
              aria-label="Painokäyrä"
            >
              <polyline
                points={chartPoints}
                fill="none"
                stroke="rgb(249 115 22)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <div className="flex h-[72px] items-center justify-center text-[10px] font-bold text-stone-400 uppercase tracking-wider">
              Lisää vähintään 2 punnitusta
            </div>
          )}
        </div>

        <div className="mt-2 flex items-baseline gap-1">
          <span className="text-2xl font-black text-stone-800">
            {lastWeightEntry?.weight || "—"}
          </span>
          {lastWeightEntry?.weight && <span className="text-[10px] font-bold text-stone-400">g</span>}
        </div>
        <p className="text-[10px] font-bold text-stone-400 mt-1 uppercase">
          {firstWeightEntry && lastWeightEntry
            ? `${new Date(firstWeightEntry.date).toLocaleDateString('fi-FI')} - ${new Date(lastWeightEntry.date).toLocaleDateString('fi-FI')}`
            : "Ei mittauksia"}
        </p>
      </div>

      {/* ULOKORTTI (Uloste / brumaatio) */}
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
    </div>
  )
}

export default Stats