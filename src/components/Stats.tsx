import { useState } from "react"
import { DiaryEntry, gramsToDisplayWeight, getWeightUnit } from "../types"
import { useTranslation } from "../i18n/useTranslation"

/** Local-time calendar day of a "YYYY-MM-DD" entry date (new Date("YYYY-MM-DD") would be UTC midnight). */
const toLocalDay = (dateValue: string) => {
  const [year, month, day] = dateValue.slice(0, 10).split("-").map(Number)
  return new Date(year, (month || 1) - 1, day || 1)
}

/** Whole calendar days from `from` to today in the user's local time: same day = 0, yesterday = 1. */
const calendarDaysSince = (dateValue: string, now: Date) => {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((today.getTime() - toLocalDay(dateValue).getTime()) / (1000 * 60 * 60 * 24))
}

/**
 * From how many days without a poop the card turns red. Cats and dogs match the
 * reminder banner (24h / 48h); reptiles poop less often, so a week.
 */
const POOP_WARNING_DAYS: Record<string, number> = { cat: 1, dog: 2 }
const DEFAULT_POOP_WARNING_DAYS = 7

const Stats = ({ entries, petSpecies }: { entries: DiaryEntry[], petSpecies?: string }) => {
  const { t, locale } = useTranslation()
  const [isWeightChartOpen, setIsWeightChartOpen] = useState(false)

  if (entries.length === 0) return null

  const isReptile = petSpecies === "lizard"
  const weightUnit = getWeightUnit(petSpecies)
  const now = new Date()
  const toTimestamp = (dateValue: string) => new Date(dateValue).getTime()
  const sixMonthsAgo = new Date(now)
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6)
  const entriesByDateDesc = [...entries].sort((a, b) => toTimestamp(b.date) - toTimestamp(a.date))
  
  const allWeightEntries = [...entries]
    .filter((entry) => Number(entry.weight) > 0)
    .sort((a, b) => toTimestamp(a.date) - toTimestamp(b.date))

  const weightEntries = allWeightEntries.filter(
    (entry) => toTimestamp(entry.date) >= sixMonthsAgo.getTime()
  )

  const lastWeightEntry = weightEntries[weightEntries.length - 1]
  const firstWeightEntry = weightEntries[0]
  
  const lastPoopEntry = entriesByDateDesc.find((entry) => entry.hasPooped)
  // Brumation counts as active only if the most recent entry is marked as resting.
  const isBrumating = isReptile && Boolean(entriesByDateDesc[0]?.is_brumating)

  let brumationDurationDays: number | null = null
  if (isBrumating) {
    const currentBrumationStreak: DiaryEntry[] = []
    for (const entry of entriesByDateDesc) {
      if (!entry.is_brumating) break
      currentBrumationStreak.push(entry)
    }

    const brumationStartEntry = currentBrumationStreak[currentBrumationStreak.length - 1]
    if (brumationStartEntry) {
      brumationDurationDays = calendarDaysSince(brumationStartEntry.date, now)
    }
  }

  const daysSince = lastPoopEntry ? calendarDaysSince(lastPoopEntry.date, now) : null
  const poopWarningDays = (petSpecies && POOP_WARNING_DAYS[petSpecies]) || DEFAULT_POOP_WARNING_DAYS
  const isPoopOverdue = daysSince !== null && daysSince >= poopWarningDays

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
    <div className="grid grid-cols-2 gap-4 border-b border-stone-300 pb-6 dark:border-stone-700">
      {/* PAINOKORTTI -> painokäyrä 6kk */}
      <button
        type="button"
        onClick={() => setIsWeightChartOpen(true)}
        className="relative overflow-hidden p-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 "
      >
        <div className="absolute top-0 right-0 p-2 opacity-10 text-4xl font-extrabold text-orange-900">📈</div>
        <span className="text-[10px] font-extrabold uppercase tracking-widest text-stone-400 dark:text-stone-300">{t("stats.weightChart")}</span>

        <div className="mt-3 py-3">
          {weightEntries.length > 0 ? (
            <svg
              viewBox="0 0 240 80"
              className="h-[72px] w-full"
              role="img"
              aria-label={t("stats.weightChartAria")}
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
            <div className="flex h-[72px] items-center justify-center text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-300">
              {t("stats.noWeighInsRecent")}
            </div>
          )}
        </div>

        <div className="mt-2 flex items-baseline gap-1">
          <span className="text-2xl font-extrabold text-stone-800 dark:text-stone-100">
            {lastWeightEntry?.weight ? gramsToDisplayWeight(lastWeightEntry.weight, weightUnit) : "—"}
          </span>
          {lastWeightEntry?.weight && <span className="text-[10px] font-bold text-stone-400 dark:text-stone-300">{weightUnit}</span>}
        </div>
        <p className="mt-1 text-[10px] font-bold uppercase text-stone-400 dark:text-stone-300">
          {firstWeightEntry && lastWeightEntry
            ? `${new Date(firstWeightEntry.date).toLocaleDateString(locale)} - ${new Date(lastWeightEntry.date).toLocaleDateString(locale)}`
            : t("stats.noMeasurements")}
        </p>
        <p className="mt-1 text-[10px] font-bold text-orange-500 uppercase tracking-wider">{t("stats.openLarger")}</p>
      </button>

      {/* ULOKORTTI (Uloste / brumaatio) */}
      <div className="relative overflow-hidden border-l border-stone-300 p-2 pl-4 dark:border-stone-700">
        <div className="absolute top-0 right-0 p-2 opacity-10 text-4xl font-extrabold text-orange-900">💩</div>
        <span className="text-[10px] font-extrabold uppercase tracking-widest text-stone-400 dark:text-stone-300">{t("stats.digestion")}</span>
        <div className="mt-2 flex items-baseline gap-1">
          <span className={`text-4xl font-extrabold ${isBrumating ? 'text-indigo-400' : isPoopOverdue ? 'text-red-500' : 'text-stone-800 dark:text-stone-100'}`}>
            {isBrumating ? "Zzz" : daysSince ?? "–"}
          </span>
          {!isBrumating && daysSince !== null && <span className="text-xs font-bold text-stone-400 dark:text-stone-300">{t("stats.days")}</span>}
        </div>
        <p className="mt-1 text-[10px] font-bold uppercase text-stone-400 dark:text-stone-300">
          {isBrumating ? t("stats.brumating") : t("stats.sinceLastPoop")}
        </p>
        {isBrumating && brumationDurationDays !== null && (
          <div className="mt-3 rounded-xl bg-indigo-50 px-3 py-2 dark:bg-indigo-900/30">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-400 dark:text-indigo-200">{t("stats.brumationDuration")}</p>
            <p className="text-lg font-extrabold text-indigo-700">{brumationDurationDays} {t("stats.days")}</p>
          </div>
        )}
      </div>
    </div>
    {isWeightChartOpen && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 sm:p-4"
        onClick={() => setIsWeightChartOpen(false)}
      >
        <div
          className="min-h-dvh w-full overflow-y-auto bg-surface p-6 sm:min-h-0 sm:max-w-3xl sm:p-8 dark:bg-stone-900"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-stone-400 dark:text-stone-300">{t("stats.weightChartAria")}</p>
              <h3 className="text-xl font-semibold text-stone-900 dark:text-white">{t("stats.last6MonthsMeasurements")}</h3>
            </div>
            <button
              type="button"
              onClick={() => setIsWeightChartOpen(false)}
              aria-label={t("common.close")}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 text-lg font-extrabold text-stone-600 transition-colors hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-100 dark:hover:bg-stone-700"
            >
              ×
            </button>
          </div>

          <div className="p-1">
            {weightEntries.length > 0 ? (
              <svg viewBox="0 0 800 280" className="h-56 w-full" role="img" aria-label={t("stats.weightChartLargeAria")}>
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
              <div className="flex h-56 items-center justify-center text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-300">
                {t("stats.noWeighInsRecent")}
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-wide text-stone-500 dark:text-stone-300">
            <span>{t("stats.weighIns", { count: weightEntries.length })}</span>
            {weightEntries.length > 0 && (
              <>
                <span>{t("stats.min", { value: gramsToDisplayWeight(largeChart.minWeight, weightUnit), unit: weightUnit })}</span>
                <span>{t("stats.max", { value: gramsToDisplayWeight(largeChart.maxWeight, weightUnit), unit: weightUnit })}</span>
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