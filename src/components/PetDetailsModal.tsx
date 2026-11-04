import { ChangeEvent, FormEvent, useRef, useState } from "react"
import { Pet, PetSpecies, SPECIES_OPTIONS } from "../types"
import { useTranslation } from "../i18n/useTranslation"
import { getBreedSuggestions } from "../i18n/breeds"
import BreedAutocomplete from "./BreedAutocomplete"

interface PetDetailsModalProps {
  pet: Pet
  isSaving: boolean
  error: string | null
  onSave: (updates: { species: PetSpecies; breed: string; age: number | null; notes: string }) => Promise<boolean>
  isPhotoBusy: boolean
  photoError: string | null
  onUploadPhoto: (file: File) => void | Promise<void>
  onRemovePhoto: () => void | Promise<void>
  onClose: () => void
}

const BREED_PLACEHOLDER_KEY: Partial<Record<PetSpecies, string>> = {
  cat: "petDetails.breedPlaceholderCat",
  lizard: "petDetails.breedPlaceholderLizard",
}

const PetDetailsModal = ({
  pet,
  isSaving,
  error,
  onSave,
  isPhotoBusy,
  photoError,
  onUploadPhoto,
  onRemovePhoto,
  onClose
}: PetDetailsModalProps) => {
  const { t, language } = useTranslation()
  const [species, setSpecies] = useState<PetSpecies>(pet.species)
  const [breed, setBreed] = useState(pet.breed ?? "")
  const [age, setAge] = useState(pet.age != null ? String(pet.age) : "")
  const [notes, setNotes] = useState(pet.notes ?? "")

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [fileTypeError, setFileTypeError] = useState(false)
  const speciesIcon = (SPECIES_OPTIONS.find((opt) => opt.value === pet.species) ?? SPECIES_OPTIONS[SPECIES_OPTIONS.length - 1]).icon

  const handlePhotoSelected = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    if (!file.type.startsWith("image/")) {
      setFileTypeError(true)
      return
    }
    setFileTypeError(false)
    void onUploadPhoto(file)
  }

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
        className="relative min-h-dvh w-full rounded-none border-0 bg-surface p-5 pt-16 shadow-none sm:min-h-0 sm:max-w-2xl sm:rounded-[2rem] sm:border sm:border-stone-200 sm:p-6 sm:shadow-sm dark:bg-stone-900 dark:sm:border-stone-700"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={t("petDetails.heading")}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t("common.close")}
          className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 text-lg font-extrabold text-stone-600 shadow-md transition hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
        >
          ×
        </button>

        <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-stone-400 dark:text-stone-400">
          {t("petDetails.heading")}
        </p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight text-stone-900 dark:text-white">
          {t("petDetails.subheading", { name: pet.name })}
        </h2>

        <div className="mt-5 flex items-center gap-4 rounded-[1.5rem] bg-stone-50 p-4 dark:bg-stone-800/80">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[1.5rem] bg-gradient-to-br from-orange-400 to-orange-600 text-4xl">
            {pet.photo_url ? (
              <img
                src={pet.photo_url}
                alt={t("petDetails.photoAlt", { name: pet.name })}
                className="h-full w-full object-cover"
              />
            ) : (
              <span aria-hidden="true">{speciesIcon}</span>
            )}
          </div>
          <div className="flex flex-col items-start gap-2">
            <span className="text-xs font-semibold text-stone-500 dark:text-stone-300">{t("petDetails.photoLabel")}</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isPhotoBusy}
                className="rounded-xl bg-orange-600 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-orange-300"
              >
                {isPhotoBusy
                  ? t("petDetails.photoUploading")
                  : pet.photo_url
                    ? t("petDetails.photoChange")
                    : t("petDetails.photoAdd")}
              </button>
              {pet.photo_url && (
                <button
                  type="button"
                  onClick={() => void onRemovePhoto()}
                  disabled={isPhotoBusy}
                  className="rounded-xl bg-stone-200 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-stone-700 transition hover:bg-stone-300 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-stone-700 dark:text-stone-100 dark:hover:bg-stone-600"
                >
                  {t("petDetails.photoRemove")}
                </button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handlePhotoSelected}
              className="hidden"
              data-testid="pet-photo-input"
            />
            {(fileTypeError || photoError) && (
              <p className="text-xs font-semibold text-red-500">
                {fileTypeError ? t("petDetails.photoInvalidType") : photoError}
              </p>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-3 grid gap-3 rounded-[1.5rem] bg-stone-50 p-4 dark:bg-stone-800/80">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col text-xs font-semibold text-stone-500 dark:text-stone-300">
              <span className="flex min-h-[2rem] items-end">{t("petDetails.speciesLabel")}</span>
              <select
                value={species}
                onChange={(event) => {
                  setSpecies(event.target.value as PetSpecies)
                  setBreed("")
                }}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-surface px-3 py-2 text-sm text-stone-800 outline-none ring-orange-500 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
              >
                {SPECIES_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.icon} {t(opt.labelKey)}
                  </option>
                ))}
              </select>
            </label>

            <BreedAutocomplete
              label={t("petDetails.breedLabel")}
              value={breed}
              onChange={setBreed}
              suggestions={breedSuggestions}
              placeholder={breedPlaceholder}
              inputClassName="mt-1 w-full rounded-xl border border-stone-200 bg-surface px-3 py-2 text-sm text-stone-800 outline-none ring-orange-500 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            />

            <label className="flex flex-col text-xs font-semibold text-stone-500 dark:text-stone-300">
              <span className="flex min-h-[2rem] items-end">{t("petDetails.ageLabel")}</span>
              <input
                type="number"
                min={0}
                step={0.5}
                value={age}
                onChange={(event) => setAge(event.target.value)}
                placeholder={t("petDetails.agePlaceholder")}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-surface px-3 py-2 text-sm text-stone-800 outline-none ring-orange-500 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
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
              className="mt-1 w-full rounded-xl border border-stone-200 bg-surface px-3 py-2 text-sm text-stone-800 outline-none ring-orange-500 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            />
          </label>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-orange-300"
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
