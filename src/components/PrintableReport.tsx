import { DiaryEntry, PetSpecies, SPECIES_CARE_CATEGORIES } from "../types"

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

  return new Date(Number(year), Number(month) - 1, Number(day)).toLocaleDateString("fi-FI", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  })
}

const formatMetric = (value: number, unit: string) => (Number(value) > 0 ? `${value} ${unit}` : "-")

const PrintableReport = ({ entries, dateFrom, dateTo, petName, ownerEmail, petSpecies }: PrintableReportProps) => {
  const isReptile = petSpecies === "lizard" || petSpecies === "snake"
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
    <article className="rounded-[2rem] border border-stone-200 bg-white p-6 text-stone-900 shadow-sm sm:p-8 print-card">
      <header className="border-b border-stone-200 pb-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-stone-400">Lääkärikäyntiä varten</p>
        <h2 className="mt-2 text-2xl font-black tracking-tight text-stone-900">Eläinlääkäriraportti</h2>
        <div className="mt-3 grid gap-1 text-sm text-stone-600 sm:grid-cols-2">
          <p>
            <span className="font-semibold">Nimi:</span> {petName}
          </p>
          {ownerEmail && (
            <p>
              <span className="font-semibold">Omistaja:</span> {ownerEmail}
            </p>
          )}
          <p>
            <span className="font-semibold">Jakso:</span>{" "}
            {dateFrom && dateTo ? `${formatDate(dateFrom)} - ${formatDate(dateTo)}` : "Ei rajattu"}
          </p>
          <p>
            <span className="font-semibold">Luotu:</span> {new Date().toLocaleString("fi-FI")}
          </p>
        </div>
      </header>

      {entries.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-stone-300 bg-stone-50 px-4 py-6 text-center text-sm text-stone-500">
          Valitulla aikavälillä ei ole merkintöjä.
        </p>
      ) : (
        <>
          <section className="mt-6 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div className="rounded-2xl border border-stone-200 bg-stone-50 px-3 py-2">
              <p className="text-stone-500">Merkintöjä</p>
              <p className="text-lg font-black text-stone-900">{entries.length}</p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-stone-50 px-3 py-2">
              <p className="text-stone-500">Vettä keskim.</p>
              <p className="text-lg font-black text-stone-900">{averageWater} ml</p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-stone-50 px-3 py-2">
              <p className="text-stone-500">Uusin paino</p>
              <p className="text-lg font-black text-stone-900">{latestWeightEntry ? `${latestWeightEntry.weight} g` : "-"}</p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-stone-50 px-3 py-2">
              <p className="text-stone-500">Uusin pituus</p>
              <p className="text-lg font-black text-stone-900">{latestLengthEntry ? `${latestLengthEntry.length} cm` : "-"}</p>
            </div>
          </section>

          <section className="mt-4 grid grid-cols-2 gap-2 text-xs text-stone-600 sm:grid-cols-3">
            <p>💩 Uloste: {poopCount}</p>
            {isReptile && <p>🦎 Takin vaihto: {sheddingCount}</p>}
            {isReptile && <p>❄️ Lepo: {brumatingCount}</p>}
            {isReptile && <p>🦴 Kalsium: {calciumCount}</p>}
            {isReptile && <p>💊 Vitamiini: {vitaminCount}</p>}
            {isReptile && <p>☀️ Kalsium D3: {calciumD3Count}</p>}
            <p>💉 Lääkkeet: {medicationCount}</p>
            {careCategoryCounts.map(({ category, count }) => (
              <p key={category.key}>{category.icon} {category.label}: {count}</p>
            ))}
          </section>

          <section className="mt-6 overflow-x-auto rounded-2xl border border-stone-200">
            <table className="min-w-full border-collapse text-left text-xs sm:text-sm">
              <thead className="bg-stone-100 text-[11px] uppercase tracking-wider text-stone-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Pvm</th>
                  <th className="px-3 py-2 font-semibold">Ruoka</th>
                  <th className="px-3 py-2 font-semibold">Vesi</th>
                  <th className="px-3 py-2 font-semibold">Paino</th>
                  <th className="px-3 py-2 font-semibold">Pituus</th>
                  <th className="px-3 py-2 font-semibold">Tapahtumat</th>
                  <th className="px-3 py-2 font-semibold">Huomiot</th>
                </tr>
              </thead>
              <tbody className="text-stone-700">
                {entries.map((entry) => {
                  const tags = [
                    entry.hasPooped && "Uloste",
                    isReptile && entry.isShedding && "Takin vaihto",
                    isReptile && entry.calciumGiven && "Kalsium",
                    isReptile && entry.vitaminGiven && "Vitamiini",
                    isReptile && entry.calciumD3Given && "Kalsium D3",
                    isReptile && entry.is_brumating && "Lepo",
                    entry.medicationGiven &&
                      `Lääke${entry.medicationName ? `: ${entry.medicationName}` : ""}${entry.medicationDosage ? ` (${entry.medicationDosage})` : ""}`,
                    ...speciesCareCategories
                      .filter((category) => entry.care_flags?.[category.key])
                      .map((category) => category.label)
                  ]
                    .filter(Boolean)
                    .join(", ")

                  return (
                    <tr key={entry.id} className="border-t border-stone-100 align-top print-break-avoid">
                      <td className="px-3 py-2">{formatDate(entry.date)}</td>
                      <td className="px-3 py-2">{entry.food || "-"}</td>
                      <td className="px-3 py-2">{formatMetric(entry.water, "ml")}</td>
                      <td className="px-3 py-2">{formatMetric(entry.weight, "g")}</td>
                      <td className="px-3 py-2">{formatMetric(entry.length, "cm")}</td>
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
        Raportti tuotettu Pet Ponderings -sovelluksesta.
      </p>
    </article>
  )
}

export default PrintableReport
