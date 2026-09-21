import { FormEvent, useState } from "react"
import { Pet, PetSpecies, SPECIES_OPTIONS } from "../types"
import { useTranslation } from "../i18n/useTranslation"
import { getBreedSuggestions } from "../i18n/breeds"

interface PetDetailsModalProps {
  pet: Pet
  isSaving: boolean
  error: string | null
  onSave: (updates: { species: PetSpecies; breed: string; age: number | null; notes: string }) => Promise<boolean>
  onClose: () => void
}

const BREED_PLACEHOLDER_KEY: Partial<Record<PetSpecies, string>> = {
  cat: "petDetails.breedPlaceholderCat",
  lizard: "petDetails.breedPlaceholderLizard",
}

const PetDetailsModal = ({ pet, isSaving, error, onSave, onClose }: PetDetailsModalProps) => {
  const { t, language } = useTranslation()
  const [species, setSpecies] = useState<PetSpecies>(pet.species)
  const [breed, setBreed] = useState(pet.breed ?? "")
  const [age, setAge] = useState(pet.age != null ? String(pet.age) : "")
  const [notes, setNotes] = useState(pet.notes ?? "")

  const breedSuggestions = getBreedSuggestions(species, language)
  const breedPlaceholder = t(BREED_PLACEHOLDER_KEY[species] ?? "petDetails.breedPlaceholderGeneric")

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()

    const trimmedAge = age.trim()
    const parsedAge = trimmedAge === "" ? null : Number(trimmedAge)
    const wasSaved = await onSave({
      species,
      breed: breed.trim(),
      age: parsedAge !== null && Number.isFinite(parsedAge) ? parsedAge : null,
      notes: notes.trim()
    })
    if (wasSaved) onClose()
  }

  return (
    <div
      className="no-print fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-stone-950/55 sm:p-6 sm:pt-20"
      onClick={onClose}
      role="presentation"
    >
      <section
        className="relative min-h-dvh w-full rounded-none border-0 bg-white p-5 pt-16 shadow-none sm:min-h-0 sm:max-w-2xl sm:rounded-[2rem] sm:border sm:border-stone-200 sm:p-6 sm:shadow-sm dark:bg-stone-900 dark:sm:border-stone-700"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={t("petDetails.heading")}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t("common.close")}
          className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 text-lg font-black text-stone-600 shadow-md transition hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
        >
          ×
        </button>

        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-stone-400 dark:text-stone-400">
          {t("petDetails.heading")}
        </p>
        <h2 className="mt-1 text-xl font-black tracking-tight text-stone-900 dark:text-white">
          {t("petDetails.subheading", { name: pet.name })}
        </h2>

        <form onSubmit={handleSubmit} className="mt-5 grid gap-3 rounded-[1.5rem] bg-stone-50 p-4 dark:bg-stone-800/80">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col text-xs font-semibold text-stone-500 dark:text-stone-300">
              <span className="flex min-h-[2rem] items-end">{t("petDetails.speciesLabel")}</span>
              <select
                value={species}
                onChange={(event) => {
                  setSpecies(event.target.value as PetSpecies)
                  setBreed("")
                }}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none ring-orange-200 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
              >
                {SPECIES_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.icon} {t(opt.labelKey)}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col text-xs font-semibold text-stone-500 dark:text-stone-300">
              <span className="flex min-h-[2rem] items-end">{t("petDetails.breedLabel")}</span>
              <input
                type="text"
                list="pet-details-breed-suggestions"
                value={breed}
                onChange={(event) => setBreed(event.target.value)}
                placeholder={breedPlaceholder}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none ring-orange-200 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
              />
              {breedSuggestions.length > 0 && (
                <datalist id="pet-details-breed-suggestions">
                  {breedSuggestions.map((suggestion) => (
                    <option key={suggestion} value={suggestion} />
                  ))}
                </datalist>
              )}
            </label>

            <label className="flex flex-col text-xs font-semibold text-stone-500 dark:text-stone-300">
              <span className="flex min-h-[2rem] items-end">{t("petDetails.ageLabel")}</span>
              <input
                type="number"
                min={0}
                step={0.5}
                value={age}
                onChange={(event) => setAge(event.target.value)}
                placeholder={t("petDetails.agePlaceholder")}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none ring-orange-200 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
              />
            </label>
          </div>

          <label className="flex flex-col text-xs font-semibold text-stone-500 dark:text-stone-300">
            <span className="flex min-h-[2rem] items-end">{t("petDetails.extraInfoLabel")}</span>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder={t("petDetails.extraInfoPlaceholder")}
              rows={3}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none ring-orange-200 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            />
          </label>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-orange-300"
            >
              {isSaving ? t("petDetails.saving") : t("petDetails.saveButton")}
            </button>
          </div>
        </form>

        {error && <p className="mt-3 text-xs font-semibold text-red-500">{error}</p>}
      </section>
    </div>
  )
}

export default PetDetailsModal
