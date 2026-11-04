import { DiaryEntry, gramsToDisplayWeight, getWeightUnit, PetSpecies, SPECIES_CARE_CATEGORIES } from "../types"
import { getLocale } from "../i18n/language"
import { useTranslation } from "../i18n/useTranslation"
import { useTimeFormat } from "../i18n/useTimeFormat"

type PrintableReportProps = {
  entries: DiaryEntry[]
  dateFrom: string
  dateTo: string
  petName: string
  ownerEmail?: string
  petSpecies?: string
}

const formatDate = (value: string) => {
  const [year, month, day] = value.split("-")

  if (!year || !month || !day) {
    return value
  }

  return new Date(Number(year), Number(month) - 1, Number(day)).toLocaleDateString(getLocale(), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  })
}

const formatMetric = (value: number, unit: string) => (Number(value) > 0 ? `${value} ${unit}` : "-")

const PrintableReport = ({ entries, dateFrom, dateTo, petName, ownerEmail, petSpecies }: PrintableReportProps) => {
  const { t, locale } = useTranslation()
  const { timeFormat } = useTimeFormat()
  const isReptile = petSpecies === "lizard" || petSpecies === "snake"
  const showLength = petSpecies !== "cat" && petSpecies !== "dog"
  const weightUnit = getWeightUnit(petSpecies)
  const totalWater = entries.reduce((sum, entry) => sum + Number(entry.water || 0), 0)
  const averageWater = entries.length > 0 ? (totalWater / entries.length).toFixed(1) : "0.0"
  const poopCount = entries.filter((entry) => entry.hasPooped).length
  const sheddingCount = entries.filter((entry) => entry.isShedding).length
  const brumatingCount = entries.filter((entry) => entry.is_brumating).length
  const calciumCount = entries.filter((entry) => entry.calciumGiven).length
  const vitaminCount = entries.filter((entry) => entry.vitaminGiven).length
  const calciumD3Count = entries.filter((entry) => entry.calciumD3Given).length
  const medicationCount = entries.filter((entry) => entry.medicationGiven).length
  const speciesCareCategories = SPECIES_CARE_CATEGORIES[petSpecies as PetSpecies] ?? []
  const careCategoryCounts = speciesCareCategories.map((category) => ({
    category,
    count: entries.filter((entry) => entry.care_flags?.[category.key]).length
  }))

  const latestWeightEntry = [...entries].reverse().find((entry) => Number(entry.weight) > 0)
  const latestLengthEntry = [...entries].reverse().find((entry) => Number(entry.length) > 0)

  return (
    <article className="rounded-[2rem] border border-stone-200 bg-surface p-6 text-stone-900 shadow-sm sm:p-8 print-card">
      <header className="border-b border-stone-200 pb-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-stone-400">{t("printableReport.forVetVisit")}</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-stone-900">{t("printableReport.title")}</h2>
        <div className="mt-3 grid gap-1 text-sm text-stone-600 sm:grid-cols-2">
          <p>
            <span className="font-semibold">{t("printableReport.name")}</span> {petName}
          </p>
          {ownerEmail && (
            <p>
              <span className="font-semibold">{t("printableReport.owner")}</span> {ownerEmail}
            </p>
          )}
          <p>
            <span className="font-semibold">{t("printableReport.period")}</span>{" "}
            {dateFrom && dateTo ? `${formatDate(dateFrom)} - ${formatDate(dateTo)}` : t("printableReport.unrestricted")}
          </p>
          <p>
            <span className="font-semibold">{t("printableReport.created")}</span>{" "}
            {new Date().toLocaleString(locale, { hour12: timeFormat === "12h" })}
          </p>
        </div>
      </header>

      {entries.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-stone-300 bg-stone-50 px-4 py-6 text-center text-sm text-stone-500">
          {t("printableReport.noEntriesInRange")}
        </p>
      ) : (
        <>
          <section className="mt-6 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div className="rounded-2xl border border-stone-200 bg-stone-50 px-3 py-2">
              <p className="text-stone-500">{t("printableReport.entriesCount")}</p>
              <p className="text-lg font-extrabold text-stone-900">{entries.length}</p>
            </div>
            {isReptile && (
              <div className="rounded-2xl border border-stone-200 bg-stone-50 px-3 py-2">
                <p className="text-stone-500">{t("printableReport.averageWater")}</p>
                <p className="text-lg font-extrabold text-stone-900">{averageWater} ml</p>
              </div>
            )}
            <div className="rounded-2xl border border-stone-200 bg-stone-50 px-3 py-2">
              <p className="text-stone-500">{t("printableReport.latestWeight")}</p>
              <p className="text-lg font-extrabold text-stone-900">{latestWeightEntry ? `${gramsToDisplayWeight(latestWeightEntry.weight, weightUnit)} ${weightUnit}` : "-"}</p>
            </div>
            {showLength && (
              <div className="rounded-2xl border border-stone-200 bg-stone-50 px-3 py-2">
                <p className="text-stone-500">{t("printableReport.latestLength")}</p>
                <p className="text-lg font-extrabold text-stone-900">{latestLengthEntry ? `${latestLengthEntry.length} cm` : "-"}</p>
              </div>
            )}
          </section>

          <section className="mt-4 grid grid-cols-2 gap-2 text-xs text-stone-600 sm:grid-cols-3">
            <p>💩 {t("tags.poop")}: {poopCount}</p>
            {isReptile && <p>🦎 {t("tags.shed")}: {sheddingCount}</p>}
            {isReptile && <p>❄️ {t("tags.brumating")}: {brumatingCount}</p>}
            {isReptile && <p>🦴 {t("tags.calcium")}: {calciumCount}</p>}
            {isReptile && <p>💊 {t("tags.vitamin")}: {vitaminCount}</p>}
            {isReptile && <p>☀️ {t("tags.calciumD3")}: {calciumD3Count}</p>}
            <p>💉 {t("tags.medication")}: {medicationCount}</p>
            {careCategoryCounts.map(({ category, count }) => (
              <p key={category.key}>{category.icon} {t(category.labelKey)}: {count}</p>
            ))}
          </section>

          <section className="mt-6 overflow-x-auto rounded-2xl border border-stone-200">
            <table className="min-w-full border-collapse text-left text-xs sm:text-sm">
              <thead className="bg-stone-100 text-[11px] uppercase tracking-wider text-stone-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">{t("printableReport.tableDate")}</th>
                  <th className="px-3 py-2 font-semibold">{t("printableReport.tableFood")}</th>
                  {isReptile && <th className="px-3 py-2 font-semibold">{t("printableReport.tableWater")}</th>}
                  <th className="px-3 py-2 font-semibold">{t("printableReport.tableWeight")}</th>
                  {showLength && <th className="px-3 py-2 font-semibold">{t("printableReport.tableLength")}</th>}
                  <th className="px-3 py-2 font-semibold">{t("printableReport.tableEvents")}</th>
                  <th className="px-3 py-2 font-semibold">{t("printableReport.tableNotes")}</th>
                </tr>
              </thead>
              <tbody className="text-stone-700">
                {entries.map((entry) => {
                  const tags = [
                    entry.hasPooped && t("tags.poop"),
                    isReptile && entry.isShedding && t("tags.shed"),
                    isReptile && entry.calciumGiven && t("tags.calcium"),
                    isReptile && entry.vitaminGiven && t("tags.vitamin"),
                    isReptile && entry.calciumD3Given && t("tags.calciumD3"),
                    isReptile && entry.is_brumating && t("tags.brumating"),
                    entry.medicationGiven &&
                      `${t("tags.medicationSingular")}${entry.medicationName ? `: ${entry.medicationName}` : ""}${entry.medicationDosage ? ` (${entry.medicationDosage})` : ""}`,
                    ...speciesCareCategories
                      .filter((category) => entry.care_flags?.[category.key])
                      .map((category) => t(category.labelKey))
                  ]
                    .filter(Boolean)
                    .join(", ")

                  return (
                    <tr key={entry.id} className="border-t border-stone-100 align-top print-break-avoid">
                      <td className="px-3 py-2">{formatDate(entry.date)}</td>
                      <td className="px-3 py-2">{entry.food || "-"}</td>
                      {isReptile && <td className="px-3 py-2">{formatMetric(entry.water, "ml")}</td>}
                      <td className="px-3 py-2">{formatMetric(gramsToDisplayWeight(entry.weight, weightUnit), weightUnit)}</td>
                      {showLength && <td className="px-3 py-2">{formatMetric(entry.length, "cm")}</td>}
                      <td className="px-3 py-2">{tags || "-"}</td>
                      <td className="px-3 py-2">{entry.notes || "-"}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </section>
        </>
      )}

      <p className="print-only mt-4 text-[11px] text-stone-500">
        {t("printableReport.footer")}
      </p>
    </article>
  )
}

export default PrintableReport
