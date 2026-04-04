import { useEffect, useState } from "react"
import { DiaryEntry } from "../types"
import EntryForm from "./EntryForm"
import { supabase } from "../supabaseClient"

const IMAGE_BUCKET = import.meta.env.VITE_SUPABASE_IMAGE_BUCKET?.trim() || "entry_images"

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
    <div className="mt-4 overflow-hidden rounded-2xl border border-stone-100 bg-stone-50">
      <img src={resolvedUrl} alt={`Merkinnän kuva ${date}`} className="max-h-80 w-full object-cover" />
    </div>
  )
}

const EntryList = ({ entries, editingId, onEdit, onDelete, onUpdate }: any) => {
  return (
    <div className="space-y-6">
      {entries.map((entry: DiaryEntry) => (
        <div key={entry.id} className="group transition-all">
          {editingId === entry.id ? (
            <div className="bg-white rounded-[2.5rem] p-6 shadow-2xl border-2 border-orange-200">
              <EntryForm editingEntry={entry} onUpdate={onUpdate} onCancelEdit={() => onEdit(null)} />
            </div>
          ) : (
            <div className="bg-white rounded-[2.5rem] p-6 shadow-sm border border-stone-100 hover:shadow-md transition-all">
              <div className="flex justify-between items-center mb-4">
                <h4 className="font-black text-stone-900 text-lg">
                  {new Date(entry.date).toLocaleDateString('fi-FI', { day: 'numeric', month: 'long' })}
                </h4>
                <div className="flex gap-2">
                  <button onClick={() => onEdit(entry.id)} className="w-8 h-8 flex items-center justify-center bg-stone-50 text-stone-400 rounded-full hover:bg-orange-50 hover:text-orange-500 transition-all">✎</button>
                  <button onClick={() => onDelete(entry.id)} className="w-8 h-8 flex items-center justify-center bg-stone-50 text-stone-400 rounded-full hover:bg-red-50 hover:text-red-500 transition-all">×</button>
                </div>
              </div>

              {/* PÄIVITETYT TAGIT TÄSSÄ */}
              <div className="flex flex-wrap gap-2 mb-4">
                {entry.hasPooped && (
                  <span className="bg-orange-50 text-orange-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                    💩 Uloste
                  </span>
                )}
                {entry.isShedding && (
                  <span className="bg-blue-50 text-blue-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                    🦎 Takin vaihto
                  </span>
                )}
                {entry.calciumGiven && (
                  <span className="bg-yellow-50 text-yellow-700 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                    🦴 Kalsium
                  </span>
                )}
                {entry.vitaminGiven && (
                  <span className="bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                    💊 Vitamiini
                  </span>
                )}
                {entry.calciumD3Given && (
                  <span className="bg-amber-50 text-amber-700 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                    ☀️ Kalsium D3
                  </span>
                )}
                {entry.is_brumating && (
                  <span className="bg-indigo-50 text-indigo-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                    ❄️ Lepo
                  </span>
                )}
                {Number(entry.water) > 0 && (
                  <span className="bg-cyan-50 text-cyan-700 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                    💧 Vesi {entry.water} ml
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <p className="text-stone-700 font-medium">{entry.food || "Ei ruokailua"}</p>
                {entry.notes && <p className="text-stone-400 text-sm italic">"{entry.notes}"</p>}
              </div>

              {entry.image_path && <EntryImage storagePath={entry.image_path} date={entry.date} />}
              
              {/* Lisätty pieni näyttö painolle/pituudelle jos ne on syötetty */}
              {(entry.weight > 0 || entry.length > 0) && (
                <div className="mt-4 flex gap-4 pt-4 border-t border-stone-50 text-[10px] font-bold text-stone-400 uppercase tracking-widest">
                  {entry.weight > 0 && <span>Paino: {entry.weight}g</span>}
                  {entry.length > 0 && <span>Pituus: {entry.length}cm</span>}
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
export default EntryList