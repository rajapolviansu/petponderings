import { FormEvent, useEffect, useState } from "react"
import { Pet } from "../types"

interface PetManagerProps {
  pets: Pet[]
  activePetId: string | null
  isLoading: boolean
  isCreating: boolean
  isUpdating: boolean
  isDeleting: boolean
  error: string | null
  notice: string | null
  onSelectPet: (petId: string) => void
  onCreatePet: (name: string, memberEmails: string[]) => Promise<boolean>
  onUpdatePet: (petId: string, name: string) => Promise<boolean>
  onDeletePet: (petId: string) => Promise<boolean>
}

const parseEmails = (value: string) =>
  value
    .split(/[\n,;]+/)
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)

const PetManager = ({
  pets,
  activePetId,
  isLoading,
  isCreating,
  isUpdating,
  isDeleting,
  error,
  notice,
  onSelectPet,
  onCreatePet,
  onUpdatePet,
  onDeletePet
}: PetManagerProps) => {
  const [name, setName] = useState("")
  const [memberEmails, setMemberEmails] = useState("")
  const [editName, setEditName] = useState("")

  const activePet = activePetId ? pets.find((pet) => pet.id === activePetId) ?? null : null

  useEffect(() => {
    setEditName(activePet?.name ?? "")
  }, [activePet?.id, activePet?.name])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) return

    const wasCreated = await onCreatePet(trimmedName, parseEmails(memberEmails))
    if (!wasCreated) return

    setName("")
    setMemberEmails("")
  }

  const handleUpdateSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!activePet) return

    const trimmedName = editName.trim()
    if (!trimmedName || trimmedName === activePet.name) return

    await onUpdatePet(activePet.id, trimmedName)
  }

  const handleDeleteActivePet = async () => {
    if (!activePet) return

    await onDeletePet(activePet.id)
  }

  return (
    <section className="no-print rounded-[2rem] border border-stone-200 bg-white p-5 shadow-sm sm:p-6 dark:border-stone-700 dark:bg-stone-900">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-stone-400 dark:text-stone-400">
            Yhteinen lemmikki
          </p>
          <h2 className="mt-1 text-xl font-black tracking-tight text-stone-900 dark:text-white">
            Valitse tai luo lemmikki
          </h2>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            Saman lemmikin omistajat näkevät ja voivat muokata yhteisiä merkintöjä.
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
          {pets.map((pet) => (
            <button
              key={pet.id}
              type="button"
              onClick={() => onSelectPet(pet.id)}
              className={`rounded-2xl px-4 py-2 text-xs font-black uppercase tracking-wider transition ${
                activePetId === pet.id
                  ? "bg-stone-800 text-white shadow-md shadow-stone-200 dark:bg-orange-600 dark:shadow-orange-900/30"
                  : "bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700"
              }`}
            >
              {pet.name}
            </button>
          ))}
        </div>
      )}

      {activePet && (
        <form
          onSubmit={handleUpdateSubmit}
          className="mb-5 grid gap-3 rounded-[1.5rem] border border-stone-200 bg-white p-4 dark:border-stone-700 dark:bg-stone-900"
        >
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-stone-400 dark:text-stone-400">
              Valittu lemmikki
            </p>
            <h3 className="mt-1 text-sm font-black text-stone-800 dark:text-stone-100">
              Muokkaa lemmikkiä
            </h3>
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
            <label className="text-xs font-semibold text-stone-500 dark:text-stone-300">
              Lemmikin nimi
              <input
                type="text"
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                disabled={isUpdating || isDeleting}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-800 outline-none ring-orange-200 transition focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
              />
            </label>

            <button
              type="submit"
              disabled={isUpdating || isDeleting || !editName.trim() || editName.trim() === activePet.name}
              className="rounded-xl bg-stone-800 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:bg-stone-300 dark:bg-orange-600 dark:hover:bg-orange-700 dark:disabled:bg-stone-700"
            >
              {isUpdating ? "Tallennetaan..." : "Tallenna"}
            </button>

            <button
              type="button"
              onClick={handleDeleteActivePet}
              disabled={isUpdating || isDeleting}
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-black uppercase tracking-wider text-red-600 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950"
            >
              {isDeleting ? "Poistetaan..." : "Poista"}
            </button>
          </div>

          <p className="text-[11px] font-medium text-stone-400 dark:text-stone-500">
            Poisto poistaa lemmikin ja siihen liittyvät päiväkirjamerkinnät pysyvästi.
          </p>
        </form>
      )}

      <form onSubmit={handleSubmit} className="grid gap-3 rounded-[1.5rem] bg-stone-50 p-4 dark:bg-stone-800/80">
        <div className="grid gap-3 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end">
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
            Omistajat sähköpostilla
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
            {isCreating ? "Luodaan..." : "Luo yhteinen"}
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
