import { useEffect, useState } from "react"
import { DiaryEntry } from "../types"
import EntryForm from "./EntryForm"
import { supabase } from "../supabaseClient"

const IMAGE_BUCKET = import.meta.env.VITE_SUPABASE_IMAGE_BUCKET?.trim() || "entry_images"

const formatEntryDate = (date: string) =>
  new Date(date).toLocaleDateString("fi-FI", { day: "numeric", month: "long" })

const formatEntryTime = (createdAt?: string) => {
  if (!createdAt) return null
  const parsed = new Date(createdAt)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toLocaleTimeString("fi-FI", { hour: "2-digit", minute: "2-digit" })
}

const EntryImage = ({ storagePath, date }: { storagePath: string; date: string }) => {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null)

  useEffect(() => {
    let isMounted = true
    const trimmedPath = storagePath.trim()

    if (!trimmedPath) {
      setResolvedUrl(null)
      return () => {
        isMounted = false
      }
    }

    const resolveImageUrl = async () => {
      const { data: signedData, error: signedError } = await supabase.storage
        .from(IMAGE_BUCKET)
        .createSignedUrl(trimmedPath, 60 * 60)

      if (!isMounted) return

      if (!signedError && signedData?.signedUrl) {
        setResolvedUrl(signedData.signedUrl)
        return
      }

      const { data: publicData } = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(trimmedPath)
      setResolvedUrl(publicData.publicUrl || null)
    }

    void resolveImageUrl()

    return () => {
      isMounted = false
    }
  }, [storagePath])

  if (!resolvedUrl) return null

  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-stone-100 bg-stone-50 dark:border-stone-700 dark:bg-stone-800">
      <img src={resolvedUrl} alt={`Merkinnän kuva ${date}`} className="max-h-80 w-full object-cover" />
    </div>
  )
}

const EntryList = ({ entries, editingId, onEdit, onDelete, onUpdate, imageFolder }: any) => {
  if (!entries.length) {
    return (
      <div className="rounded-[2.5rem] border border-dashed border-stone-200 bg-white/70 p-6 text-center dark:border-stone-700 dark:bg-stone-900/60">
        <p className="text-xs font-semibold text-stone-500 dark:text-stone-300">
          Ei merkintoja valitulla suodatuksella.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {entries.map((entry: DiaryEntry) => {
        const entryTime = formatEntryTime(entry.created_at)

        return (
        <div key={entry.id} className="group transition-all">
          {editingId === entry.id ? (
            <div className="rounded-[2.5rem] border-2 border-orange-200 bg-white p-6 shadow-2xl dark:border-orange-400/50 dark:bg-stone-900 dark:shadow-stone-950/60">
              <EntryForm editingEntry={entry} onUpdate={onUpdate} onCancelEdit={() => onEdit(null)} imageFolder={imageFolder} />
            </div>
          ) : (
            <div className="rounded-[2.5rem] border border-stone-100 bg-white p-6 shadow-sm transition-all hover:shadow-md dark:border-stone-700 dark:bg-stone-900">
              <div className="flex justify-between items-center mb-4">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h4 className="text-lg font-black text-stone-900 dark:text-stone-100">
                    {formatEntryDate(entry.date)}
                  </h4>
                  {entryTime && (
                    <span className="text-sm font-semibold text-stone-400 dark:text-stone-500">
                      klo {entryTime}
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => onEdit(entry.id)} className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-50 text-stone-400 transition-all hover:bg-orange-50 hover:text-orange-500 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-orange-900/30">✎</button>
                  <button onClick={() => onDelete(entry.id)} className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-50 text-stone-400 transition-all hover:bg-red-50 hover:text-red-500 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-red-900/30">×</button>
                </div>
              </div>

              {/* PÄIVITETYT TAGIT TÄSSÄ */}
              <div className="flex flex-wrap gap-2 mb-4">
                {entry.hasPooped && (
                  <span className="rounded-full bg-orange-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-orange-600 dark:bg-orange-900/30 dark:text-orange-300">
                    💩 Uloste
                  </span>
                )}
                {entry.isShedding && (
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-blue-600 dark:bg-blue-900/30 dark:text-blue-300">
                    🦎 Takin vaihto
                  </span>
                )}
                {entry.calciumGiven && (
                  <span className="rounded-full bg-yellow-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300">
                    🦴 Kalsium
                  </span>
                )}
                {entry.vitaminGiven && (
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                    💊 Vitamiini
                  </span>
                )}
                {entry.calciumD3Given && (
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                    ☀️ Kalsium D3
                  </span>
                )}
                {entry.is_brumating && (
                  <span className="rounded-full bg-indigo-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-300">
                    ❄️ Lepo
                  </span>
                )}
                {Number(entry.water) > 0 && (
                  <span className="rounded-full bg-cyan-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300">
                    💧 Vesi {entry.water} ml
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <p className="font-medium text-stone-700 dark:text-stone-200">{entry.food || "Ei ruokailua"}</p>
                {entry.notes && <p className="text-sm italic text-stone-400 dark:text-stone-400">"{entry.notes}"</p>}
              </div>

              {entry.image_path && <EntryImage storagePath={entry.image_path} date={entry.date} />}
              
              {/* Lisätty pieni näyttö painolle/pituudelle jos ne on syötetty */}
              {(entry.weight > 0 || entry.length > 0) && (
                <div className="mt-4 flex gap-4 border-t border-stone-50 pt-4 text-[10px] font-bold uppercase tracking-widest text-stone-400 dark:border-stone-700 dark:text-stone-400">
                  {entry.weight > 0 && <span>Paino: {entry.weight}g</span>}
                  {entry.length > 0 && <span>Pituus: {entry.length}cm</span>}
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