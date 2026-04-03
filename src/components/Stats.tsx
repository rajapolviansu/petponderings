import { useState } from "react"
import { DiaryEntry } from "../types"

const Stats = ({ entries }: { entries: DiaryEntry[] }) => {
  const [isWeightChartOpen, setIsWeightChartOpen] = useState(false)

  if (entries.length === 0) return null

  const now = new Date()
  const toTimestamp = (dateValue: string) => new Date(dateValue).getTime()
  const sixMonthsAgo = new Date(now)
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6)
  
  const allWeightEntries = [...entries]
    .filter((entry) => Number(entry.weight) > 0)
    .sort((a, b) => toTimestamp(a.date) - toTimestamp(b.date))

  const weightEntries = allWeightEntries.filter(
    (entry) => toTimestamp(entry.date) >= sixMonthsAgo.getTime()
  )

  const lastWeightEntry = weightEntries[weightEntries.length - 1]
  const firstWeightEntry = weightEntries[0]
  
  const lastPoopEntry = entries.find(e => e.hasPooped)
  const lastBrumationEntry = entries.find(e => e.is_brumating)
  
  const lastPoopDate = lastPoopEntry ? toTimestamp(lastPoopEntry.date) : 0
  const lastBrumationDate = lastBrumationEntry ? toTimestamp(lastBrumationEntry.date) : 0
  
  // Jos viimeisin lepo-merkintä on uudempi kuin viimeisin uloste, oletetaan brumaatio
  const isBrumating = lastBrumationDate > lastPoopDate
  const MS_PER_DAY = 1000 * 60 * 60 * 24

  let brumationDurationDays: number | null = null
  if (isBrumating && lastBrumationEntry) {
    const brumationEntriesAfterLastPoop = entries
      .filter((entry) => entry.is_brumating && toTimestamp(entry.date) > lastPoopDate)
      .sort((a, b) => toTimestamp(b.date) - toTimestamp(a.date))

    const brumationStartEntry = brumationEntriesAfterLastPoop.length > 0
      ? brumationEntriesAfterLastPoop[brumationEntriesAfterLastPoop.length - 1]
      : lastBrumationEntry

    brumationDurationDays = Math.floor((now.getTime() - toTimestamp(brumationStartEntry.date)) / MS_PER_DAY)
  }

  const daysSince = lastPoopEntry 
    ? Math.floor((now.getTime() - toTimestamp(lastPoopEntry.date)) / MS_PER_DAY)
    : 0

  const buildChart = (chartWidth: number, chartHeight: number, chartPadding: number) => {
    const weights = weightEntries.map((entry) => Number(entry.weight))
    const minWeight = weights.length > 0 ? Math.min(...weights) : 0
    const maxWeight = weights.length > 0 ? Math.max(...weights) : 0
    const weightRange = maxWeight - minWeight
    const safeRange = weightRange === 0 ? 1 : weightRange
    const xStep = weightEntries.length > 1
      ? (chartWidth - chartPadding * 2) / (weightEntries.length - 1)
      : 0

    const points = weightEntries.map((entry, index) => {
      const value = Number(entry.weight)
      const normalized = (value - minWeight) / safeRange
      const x = chartPadding + index * xStep
      const y = chartHeight - chartPadding - normalized * (chartHeight - chartPadding * 2)

      return {
        x,
        y,
        value,
        date: entry.date
      }
    })

    return {
      points,
      polylinePoints: points.map((point) => `${point.x},${point.y}`).join(" "),
      minWeight,
      maxWeight
    }
  }

  const smallChart = buildChart(240, 80, 8)
  const largeChart = buildChart(800, 280, 24)

  return (
    <>
    <div className="grid grid-cols-2 gap-4">
      {/* PAINOKORTTI -> painokäyrä 6kk */}
      <button
        type="button"
        onClick={() => setIsWeightChartOpen(true)}
        className="bg-white p-6 rounded-[2rem] shadow-sm border border-stone-100 relative overflow-hidden text-left transition-all hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
      >
        <div className="absolute top-0 right-0 p-2 opacity-10 text-4xl font-black text-orange-900">📈</div>
        <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest">Painokäyrä (6 kk)</span>

        <div className="mt-3 rounded-2xl border border-stone-100 bg-stone-50/70 px-2 py-3">
          {weightEntries.length > 0 ? (
            <svg
              viewBox="0 0 240 80"
              className="h-[72px] w-full"
              role="img"
              aria-label="Painokäyrä"
            >
              {smallChart.points.length > 1 && (
                <polyline
                  points={smallChart.polylinePoints}
                  fill="none"
                  stroke="rgb(249 115 22)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {smallChart.points.map((point) => (
                <circle key={`${point.date}-${point.value}`} cx={point.x} cy={point.y} r="2.5" fill="rgb(249 115 22)" />
              ))}
            </svg>
          ) : (
            <div className="flex h-[72px] items-center justify-center text-[10px] font-bold text-stone-400 uppercase tracking-wider">
              Ei punnituksia viimeisen 6 kk ajalta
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
        <p className="mt-1 text-[10px] font-bold text-orange-500 uppercase tracking-wider">Avaa suurempana</p>
      </button>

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
        {isBrumating && brumationDurationDays !== null && (
          <div className="mt-3 rounded-xl bg-indigo-50 px-3 py-2">
            <p className="text-[10px] font-black text-indigo-400 uppercase tracking-wider">Brumaation kesto</p>
            <p className="text-lg font-black text-indigo-700">{brumationDurationDays} pv</p>
          </div>
        )}
      </div>
    </div>
    {isWeightChartOpen && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-4"
        onClick={() => setIsWeightChartOpen(false)}
      >
        <div
          className="w-full max-w-3xl rounded-[2rem] border border-stone-200 bg-white p-6 shadow-2xl sm:p-8"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-stone-400">Painokäyrä</p>
              <h3 className="text-xl font-black text-stone-900">Viimeisen 6 kk mittaukset</h3>
            </div>
            <button
              type="button"
              onClick={() => setIsWeightChartOpen(false)}
              className="rounded-full bg-stone-100 px-3 py-1 text-xs font-black text-stone-600 transition-colors hover:bg-stone-200"
            >
              Sulje
            </button>
          </div>

          <div className="rounded-2xl border border-stone-100 bg-stone-50 p-3 sm:p-4">
            {weightEntries.length > 0 ? (
              <svg viewBox="0 0 800 280" className="h-56 w-full" role="img" aria-label="Painokäyrä suurempana">
                {largeChart.points.length > 1 && (
                  <polyline
                    points={largeChart.polylinePoints}
                    fill="none"
                    stroke="rgb(249 115 22)"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {largeChart.points.map((point) => (
                  <circle key={`${point.date}-large-${point.value}`} cx={point.x} cy={point.y} r="5" fill="rgb(249 115 22)" />
                ))}
              </svg>
            ) : (
              <div className="flex h-56 items-center justify-center text-xs font-bold uppercase tracking-wider text-stone-400">
                Ei punnituksia viimeisen 6 kk ajalta
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-wide text-stone-500">
            <span>Punnituksia: {weightEntries.length}</span>
            {weightEntries.length > 0 && (
              <>
                <span>Min: {largeChart.minWeight}g</span>
                <span>Max: {largeChart.maxWeight}g</span>
              </>
            )}
          </div>
        </div>
      </div>
    )}
    </>
  )
}

export default Stats