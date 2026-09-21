import { FormEvent, useState } from "react"
import { Pet, PetSpecies, SPECIES_OPTIONS } from "../types"
import { useTranslation } from "../i18n/useTranslation"
import { getBreedSuggestions } from "../i18n/breeds"
import PetMembersManager from "./PetMembersManager"

interface PetManagerProps {
  pets: Pet[]
  activePetId: string | null
  currentUserId: string
  isLoading: boolean
  isCreating: boolean
  deletingPetId: string | null
  error: string | null
  notice: string | null
  onSelectPet: (petId: string) => void
  onCreatePet: (
    name: string,
    species: PetSpecies,
    memberEmails: string[],
    breed: string,
    age: number | null
  ) => Promise<boolean>
  onDeletePet: (petId: string) => void
}

const BREED_PLACEHOLDER_KEY: Partial<Record<PetSpecies, string>> = {
  cat: "petManager.breedPlaceholderCat",
  lizard: "petManager.breedPlaceholderLizard",
}

const parseEmails = (value: string) =>
  value
    .split(/[\n,;]+/)
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)

const PetManager = ({
  pets,
  activePetId,
  currentUserId,
  isLoading,
  isCreating,
  deletingPetId,
  error,
  notice,
  onSelectPet,
  onCreatePet,
  onDeletePet
}: PetManagerProps) => {
  const { t, language } = useTranslation()
  const activePet = activePetId ? pets.find((pet) => pet.id === activePetId) ?? null : null
  const [name, setName] = useState("")
  const [species, setSpecies] = useState<PetSpecies>("lizard")
  const [breed, setBreed] = useState("")
  const [age, setAge] = useState("")
  const [memberEmails, setMemberEmails] = useState("")

  const breedSuggestions = getBreedSuggestions(species, language)
  const breedPlaceholder = t(BREED_PLACEHOLDER_KEY[species] ?? "petManager.breedPlaceholderGeneric")

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) return

    const trimmedAge = age.trim()
    const parsedAge = trimmedAge === "" ? null : Number(trimmedAge)
    const wasCreated = await onCreatePet(
      trimmedName,
      species,
      parseEmails(memberEmails),
      breed.trim(),
      parsedAge !== null && Number.isFinite(parsedAge) ? parsedAge : null
    )
    if (!wasCreated) return

    setName("")
    setSpecies("lizard")
    setBreed("")
    setAge("")
    setMemberEmails("")
  }

  return (
    <section className="no-print rounded-[2rem] border border-stone-200 bg-white p-5 shadow-sm sm:p-6 dark:border-stone-700 dark:bg-stone-900">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-stone-400 dark:text-stone-400">
            {t("petManager.heading")}
          </p>
          <h2 className="mt-1 text-xl font-black tracking-tight text-stone-900 dark:text-white">
            {t("petManager.subheading")}
          </h2>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            {t("petManager.intro")}
          </p>
        </div>
        {isLoading && (
          <span className="rounded-full bg-stone-100 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-stone-500 dark:bg-stone-800 dark:text-stone-300">
            {t("common.loading")}
          </span>
        )}
      </div>

      {pets.length > 0 && (
        <div className="mb-5 flex flex-wrap gap-2">
          {pets.map((pet) => {
            const petSpecies = SPECIES_OPTIONS.find(s => s.value === pet.species) || SPECIES_OPTIONS[SPECIES_OPTIONS.length - 1];
            const isDeleting = deletingPetId === pet.id
            return (
              <div
                key={pet.id}
                className={`flex items-center gap-1 rounded-2xl pl-1 pr-1 transition ${
                  activePetId === pet.id
                    ? "bg-stone-800 shadow-md shadow-stone-200 dark:bg-orange-600 dark:shadow-orange-900/30"
                    : "bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectPet(pet.id)}
                  className={`flex items-center gap-2 rounded-l-xl py-1.5 pl-3 pr-2 text-xs font-black uppercase tracking-wider ${
                    activePetId === pet.id ? "text-white" : "text-stone-600 dark:text-stone-300"
                  }`}
                >
                  <span>{petSpecies.icon}</span>
                  {pet.name}
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePet(pet.id)}
                  disabled={isDeleting}
                  aria-label={t("petManager.deletePetAria", { name: pet.name })}
                  title={t("petManager.deletePetAria", { name: pet.name })}
                  className={`flex h-6 w-6 items-center justify-center rounded-lg text-sm font-black transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    activePetId === pet.id
                      ? "text-white/70 hover:bg-white/20 hover:text-white"
                      : "text-stone-400 hover:bg-stone-300 hover:text-stone-700 dark:text-stone-400 dark:hover:bg-stone-600 dark:hover:text-stone-100"
                  }`}
                >
                  {isDeleting ? "…" : "✕"}
                </button>
              </div>
            )
          })}
        </div>
      )}

      {activePet && <PetMembersManager petId={activePet.id} petName={activePet.name} currentUserId={currentUserId} />}

      <form onSubmit={handleSubmit} className="mt-5 grid gap-3 rounded-[1.5rem] bg-stone-50 p-4 dark:bg-stone-800/80">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <label className="text-xs font-semibold text-stone-500 dark:text-stone-300">
            {t("petManager.petNameLabel")}
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t("petManager.petNamePlaceholder")}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none ring-orange-200 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            />
          </label>

          <label className="text-xs font-semibold text-stone-500 dark:text-stone-300">
            {t("petManager.speciesLabel")}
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

          <label className="text-xs font-semibold text-stone-500 dark:text-stone-300">
            {t("petManager.breedLabel")}
            <input
              type="text"
              list="pet-breed-suggestions"
              value={breed}
              onChange={(event) => setBreed(event.target.value)}
              placeholder={breedPlaceholder}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none ring-orange-200 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            />
            {breedSuggestions.length > 0 && (
              <datalist id="pet-breed-suggestions">
                {breedSuggestions.map((suggestion) => (
                  <option key={suggestion} value={suggestion} />
                ))}
              </datalist>
            )}
          </label>

          <label className="text-xs font-semibold text-stone-500 dark:text-stone-300">
            {t("petManager.ageLabel")}
            <input
              type="number"
              min={0}
              step={0.5}
              value={age}
              onChange={(event) => setAge(event.target.value)}
              placeholder={t("petManager.agePlaceholder")}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none ring-orange-200 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <label className="text-xs font-semibold text-stone-500 dark:text-stone-300">
            {t("petManager.membersLabel")}
            <input
              type="text"
              value={memberEmails}
              onChange={(event) => setMemberEmails(event.target.value)}
              placeholder={t("petManager.membersPlaceholder")}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none ring-orange-200 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            />
          </label>

          <button
            type="submit"
            disabled={isCreating || !name.trim()}
            className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-orange-300"
          >
            {isCreating ? t("petManager.creating") : t("common.createPet")}
          </button>
        </div>
        <p className="text-[11px] font-medium text-stone-400 dark:text-stone-500">
          {t("petManager.helperText")}
        </p>
      </form>

      {error && <p className="mt-3 text-xs font-semibold text-red-500">{error}</p>}
      {notice && <p className="mt-3 text-xs font-semibold text-emerald-600 dark:text-emerald-400">{notice}</p>}
      {!isLoading && pets.length === 0 && (
        <p className="mt-4 rounded-2xl border border-dashed border-stone-200 bg-white px-4 py-5 text-center text-sm text-stone-500 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300">
          {t("petManager.emptyState")}
        </p>
      )}
    </section>
  )
}

export default PetManager
