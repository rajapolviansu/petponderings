import { FormEvent, useState } from "react"
import { Pet, PetSpecies } from "../types"

interface PetManagerProps {
  pets: Pet[]
  activePetId: string | null
  isLoading: boolean
  isCreating: boolean
  error: string | null
  notice: string | null
  onSelectPet: (petId: string) => void
  onCreatePet: (name: string, species: PetSpecies, memberEmails: string[]) => Promise<boolean>
}

const parseEmails = (value: string) =>
  value
    .split(/[\n,;]+/)
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)

const SPECIES_OPTIONS = [
  { value: "lizard", label: "Lisko", icon: "🦎" },
  { value: "cat", label: "Kissa", icon: "🐱" },
  { value: "dog", label: "Koira", icon: "🐶" },
  { value: "parrot", label: "Papukaija", icon: "🦜" },
  { value: "snake", label: "Käärme", icon: "🐍" },
  { value: "rat", label: "Rotta", icon: "🐀" },
  { value: "hamster", label: "Hamsteri", icon: "🐹" },
  { value: "other", label: "Muu", icon: "🐾" }
]

const PetManager = ({
  pets,
  activePetId,
  isLoading,
  isCreating,
  error,
  notice,
  onSelectPet,
  onCreatePet
}: PetManagerProps) => {
  const [name, setName] = useState("")
  const [species, setSpecies] = useState<PetSpecies>("lizard")
  const [memberEmails, setMemberEmails] = useState("")

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) return

    const wasCreated = await onCreatePet(trimmedName, species, parseEmails(memberEmails))
    if (!wasCreated) return

    setName("")
    setSpecies("lizard")
    setMemberEmails("")
  }

  return (
    <section className="no-print rounded-[2rem] border border-stone-200 bg-white p-5 shadow-sm sm:p-6 dark:border-stone-700 dark:bg-stone-900">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-stone-400 dark:text-stone-400">
            Lemmikit
          </p>
          <h2 className="mt-1 text-xl font-black tracking-tight text-stone-900 dark:text-white">
            Valitse tai lisää lemmikki
          </h2>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            Lemmikki voi olla vain sinun, tai voit halutessasi jakaa sen toisen omistajan kanssa alla.
          </p>
        </div>
        {isLoading && (
          <span className="rounded-full bg-stone-100 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-stone-500 dark:bg-stone-800 dark:text-stone-300">
            Ladataan...
          </span>
        )}
      </div>

      {pets.length > 0 && (
        <div className="mb-5 flex flex-wrap gap-2">
          {pets.map((pet) => {
            const petSpecies = SPECIES_OPTIONS.find(s => s.value === pet.species) || SPECIES_OPTIONS[SPECIES_OPTIONS.length - 1];
            return (
              <button
                key={pet.id}
                type="button"
                onClick={() => onSelectPet(pet.id)}
                className={`flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-black uppercase tracking-wider transition ${
                  activePetId === pet.id
                    ? "bg-stone-800 text-white shadow-md shadow-stone-200 dark:bg-orange-600 dark:shadow-orange-900/30"
                    : "bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700"
                }`}
              >
                <span>{petSpecies.icon}</span>
                {pet.name}
              </button>
            )
          })}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid gap-3 rounded-[1.5rem] bg-stone-50 p-4 dark:bg-stone-800/80">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1.4fr_auto] sm:items-end">
          <label className="text-xs font-semibold text-stone-500 dark:text-stone-300">
            Lemmikin nimi
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Esim. Aamos Loki"
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none ring-orange-200 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            />
          </label>

          <label className="text-xs font-semibold text-stone-500 dark:text-stone-300">
            Laji
            <select
              value={species}
              onChange={(event) => setSpecies(event.target.value as PetSpecies)}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none ring-orange-200 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            >
              {SPECIES_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.icon} {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-semibold text-stone-500 dark:text-stone-300">
            Muut omistajat sähköpostilla (valinnainen)
            <input
              type="text"
              value={memberEmails}
              onChange={(event) => setMemberEmails(event.target.value)}
              placeholder="toinen.omistaja@example.com"
              className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none ring-orange-200 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
            />
          </label>

          <button
            type="submit"
            disabled={isCreating || !name.trim()}
            className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-orange-300"
          >
            {isCreating ? "Luodaan..." : "Luo lemmikki"}
          </button>
        </div>
        <p className="text-[11px] font-medium text-stone-400 dark:text-stone-500">
          Kutsuttu omistaja saa sähköpostiin kirjautumislinkin. Kun hän kirjautuu samalla osoitteella, lemmikki ja
          yhteiset merkinnät tulevat näkyviin.
        </p>
      </form>

      {error && <p className="mt-3 text-xs font-semibold text-red-500">{error}</p>}
      {notice && <p className="mt-3 text-xs font-semibold text-emerald-600 dark:text-emerald-400">{notice}</p>}
      {!isLoading && pets.length === 0 && (
        <p className="mt-4 rounded-2xl border border-dashed border-stone-200 bg-white px-4 py-5 text-center text-sm text-stone-500 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300">
          Luo ensimmäinen lemmikki, jotta päiväkirjamerkintöjä voi tallentaa.
        </p>
      )}
    </section>
  )
}

export default PetManager
