import { DiaryEntry, gramsToDisplayWeight, getWeightUnit, PetSpecies, SPECIES_CARE_CATEGORIES } from "../types"
import EntryForm from "./EntryForm"
import EntryImages from "./EntryImages"
import { getEntryImagePaths } from "../utils/entryImages"
import { useTranslation } from "../i18n/useTranslation"
import { getLocale } from "../i18n/language"
import { useTimeFormat } from "../i18n/useTimeFormat"
import { Glyph } from "./icons"

const formatEntryDate = (date: string) =>
  new Date(date).toLocaleDateString(getLocale(), { day: "numeric", month: "long" })

const formatEntryTime = (createdAt: string | undefined, hour12: boolean) => {
  if (!createdAt) return null
  const parsed = new Date(createdAt)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit", hour12 })
}

const EntryList = ({ entries, editingId, onEdit, onDelete, onUpdate, petId, petSpecies, recentFoods, onRemoveRecentFood }: any) => {
  const { t } = useTranslation()
  const { timeFormat } = useTimeFormat()

  if (!entries.length) {
    return (
      <div className="rounded-[2.5rem] border border-dashed border-stone-200 bg-surface/70 p-6 text-center dark:border-stone-700 dark:bg-stone-900/60">
        <p className="text-xs font-semibold text-stone-500 dark:text-stone-300">
          {t("entryList.noEntries")}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {entries.map((entry: DiaryEntry) => {
        const entryTime = formatEntryTime(entry.created_at, timeFormat === "12h")
        const imagePaths = getEntryImagePaths(entry)
        const isReptile = petSpecies === "lizard" || petSpecies === "snake"
        const speciesCareCategories = SPECIES_CARE_CATEGORIES[petSpecies as PetSpecies] ?? []
        const weightUnit = getWeightUnit(petSpecies)

        return (
        <div key={entry.id} className="group transition-all">
          {editingId === entry.id ? (
            <div className="rounded-[2.5rem] border-2 border-orange-200 bg-surface p-6 shadow-2xl dark:border-orange-400/50 dark:bg-stone-900 dark:shadow-stone-950/60">
              <EntryForm editingEntry={entry} onUpdate={onUpdate} onCancelEdit={() => onEdit(null)} petId={petId} petSpecies={petSpecies} recentFoods={recentFoods} onRemoveRecentFood={onRemoveRecentFood} />
            </div>
          ) : (
            <div className="rounded-[2.5rem] border border-stone-100 bg-surface p-6 shadow-sm transition-all hover:shadow-md dark:border-stone-700 dark:bg-stone-900">
              <div className="flex justify-between items-center mb-4">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h4 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
                    {formatEntryDate(entry.date)}
                  </h4>
                  {entryTime && (
                    <span className="text-sm font-semibold text-stone-400 dark:text-stone-500">
                      {t("entryList.at", { time: entryTime })}
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => onEdit(entry.id)} className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-50 text-stone-400 transition-all hover:bg-orange-50 hover:text-orange-500 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-orange-900/30">✎</button>
                  <button onClick={() => onDelete(entry.id)} className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-50 text-stone-400 transition-all hover:bg-red-50 hover:text-red-500 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-red-900/30">×</button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 mb-4">
                {entry.hasPooped && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-orange-600 dark:bg-orange-900/30 dark:text-orange-300">
                    <Glyph icon="💩" className="h-3 w-3" /> {t("tags.poop")}
                  </span>
                )}
                {isReptile && entry.isShedding && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-blue-600 dark:bg-blue-900/30 dark:text-blue-300">
                    <Glyph icon="🦎" className="h-3 w-3" /> {t("tags.shed")}
                  </span>
                )}
                {isReptile && entry.calciumGiven && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-yellow-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300">
                    <Glyph icon="🦴" className="h-3 w-3" /> {t("tags.calcium")}
                  </span>
                )}
                {isReptile && entry.vitaminGiven && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                    <Glyph icon="💊" className="h-3 w-3" /> {t("tags.vitamin")}
                  </span>
                )}
                {isReptile && entry.calciumD3Given && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                    <Glyph icon="☀️" className="h-3 w-3" /> {t("tags.calciumD3")}
                  </span>
                )}
                {isReptile && entry.is_brumating && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-300">
                    <Glyph icon="❄️" className="h-3 w-3" /> {t("tags.brumating")}
                  </span>
                )}
                {entry.medicationGiven && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-rose-600 dark:bg-rose-900/30 dark:text-rose-300">
                    <Glyph icon="💉" className="h-3 w-3" /> {t("tags.medicationSingular")}{entry.medicationName ? `: ${entry.medicationName}` : ""}{entry.medicationDosage ? ` (${entry.medicationDosage})` : ""}
                  </span>
                )}
                {speciesCareCategories
                  .filter((category) => entry.care_flags?.[category.key])
                  .map((category) => (
                    <span
                      key={category.key}
                      className="inline-flex items-center gap-1 rounded-full bg-stone-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-stone-600 dark:bg-stone-800 dark:text-stone-300"
                    >
                      <Glyph icon={category.icon} className="h-3 w-3" /> {t(category.labelKey)}
                    </span>
                  ))}
                {Number(entry.water) > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-cyan-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300">
                    <Glyph icon="💧" className="h-3 w-3" /> {t("tags.water")} {entry.water} ml
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <p className="font-medium text-stone-700 dark:text-stone-200">{entry.food || t("entryList.noFood")}</p>
                {entry.notes && <p className="text-sm italic text-stone-400 dark:text-stone-400">"{entry.notes}"</p>}
              </div>

              {imagePaths.length > 0 && (
                <EntryImages storagePaths={imagePaths} date={entry.date} />
              )}
              
              {(entry.weight > 0 || entry.length > 0) && (
                <div className="mt-4 flex gap-4 border-t border-stone-50 pt-4 text-[10px] font-bold uppercase tracking-widest text-stone-400 dark:border-stone-700 dark:text-stone-400">
                  {entry.weight > 0 && <span>{t("entryList.weight", { value: gramsToDisplayWeight(entry.weight, weightUnit), unit: weightUnit })}</span>}
                  {entry.length > 0 && <span>{t("entryList.length", { value: entry.length })}</span>}
                </div>
              )}
            </div>
          )}
        </div>
      )})}
    </div>
  )
}
export default EntryList
