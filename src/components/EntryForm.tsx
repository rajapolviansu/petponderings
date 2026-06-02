import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react"
import { DiaryEntry } from "../types"
import { supabase } from "../supabaseClient"

interface Props {
  onAdd?: (entry: DiaryEntry) => void | Promise<void>
  onUpdate?: (entry: DiaryEntry) => void | Promise<void>
  editingEntry?: DiaryEntry | null
  onCancelEdit?: () => void
  imageFolder?: string
}

const IMAGE_BUCKET = import.meta.env.VITE_SUPABASE_IMAGE_BUCKET?.trim() || "entry_images"
type ToggleField = "hasPooped" | "isShedding" | "calciumGiven" | "vitaminGiven" | "calciumD3Given" | "is_brumating"

const EntryForm = ({ onAdd, onUpdate, editingEntry, onCancelEdit, imageFolder }: Props) => {
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [resolvedImageUrl, setResolvedImageUrl] = useState<string | null>(null)
  const localPreviewUrlRef = useRef<string | null>(null)
  const [formData, setFormData] = useState<Partial<DiaryEntry>>(
    editingEntry || {
      date: new Date().toISOString().split('T')[0],
      food: "",
      water: 0,
      hasPooped: false,
      isShedding: false,
      calciumGiven: false,
      vitaminGiven: false,
      calciumD3Given: false,
      is_brumating: false,
      weight: 0,
      length: 0,
      notes: "",
      mood: "Aktiivinen"
    }
  )

  const buildEntryPayload = (isUpdate = false): Partial<DiaryEntry> => {
    const { image_path, ...rest } = formData
    const trimmedPath = image_path?.trim()

    if (trimmedPath) {
      return { ...rest, image_path: trimmedPath }
    }

    if (isUpdate && editingEntry?.image_path) {
      return { ...rest, image_path: null }
    }

    return rest
  }

  const clearLocalPreviewUrl = () => {
    if (!localPreviewUrlRef.current) return
    URL.revokeObjectURL(localPreviewUrlRef.current)
    localPreviewUrlRef.current = null
  }

  useEffect(() => {
    let isMounted = true

    const resolveImageUrlForPreview = async () => {
      const path = formData.image_path?.trim()
      if (!path) {
        clearLocalPreviewUrl()
        setResolvedImageUrl(null)
        return
      }

      const { data: signedData, error: signedError } = await supabase.storage
        .from(IMAGE_BUCKET)
        .createSignedUrl(path, 60 * 60)

      if (!isMounted) return

      if (!signedError && signedData?.signedUrl) {
        clearLocalPreviewUrl()
        setResolvedImageUrl(signedData.signedUrl)
        return
      }

      const { data: publicData } = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path)
      clearLocalPreviewUrl()
      setResolvedImageUrl(publicData.publicUrl || null)
    }

    void resolveImageUrlForPreview()

    return () => {
      isMounted = false
    }
  }, [formData.image_path])

  useEffect(() => {
    return () => {
      clearLocalPreviewUrl()
    }
  }, [])

  const handleImageFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    setUploadError(null)
    clearLocalPreviewUrl()
    const localPreviewUrl = URL.createObjectURL(file)
    localPreviewUrlRef.current = localPreviewUrl
    setResolvedImageUrl(localPreviewUrl)

    const uploadImage = async () => {
      setIsUploadingImage(true)
      try {
        const { data: userData, error: userError } = await supabase.auth.getUser()
        if (userError) throw userError
        if (!userData.user) throw new Error("Kirjaudu sisään ennen kuvan latausta.")

        const fileExtension = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "")
        const safeExtension = fileExtension || "jpg"
        const folder = imageFolder?.trim() || userData.user.id
        const path = `${folder}/${Date.now()}-${crypto.randomUUID()}.${safeExtension}`

        const { error: uploadErr } = await supabase.storage
          .from(IMAGE_BUCKET)
          .upload(path, file, {
            cacheControl: "3600",
            upsert: false,
            contentType: file.type || "image/jpeg"
          })
        if (uploadErr) {
          if (uploadErr.message?.toLowerCase().includes("bucket not found")) {
            throw new Error(
              `Bucket '${IMAGE_BUCKET}' puuttuu Supabasesta. Luo bucket tai aseta VITE_SUPABASE_IMAGE_BUCKET oikein.`
            )
          }
          throw uploadErr
        }

        setFormData((current) => ({ ...current, image_path: path }))
      } catch (err: any) {
        console.error("Kuvan lataus epäonnistui:", err?.message)
        setUploadError(err?.message || "Kuvan lataus epäonnistui.")
      } finally {
        setIsUploadingImage(false)
        event.target.value = ""
      }
    }

    void uploadImage()
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (isUploadingImage) {
      alert("Kuva latautuu vielä. Odota hetki ja yritä uudelleen.")
      return
    }

    const payload = buildEntryPayload(Boolean(editingEntry))

    if (editingEntry && onUpdate) {
      await onUpdate(payload as DiaryEntry)
    } else if (onAdd) {
      await onAdd({ ...payload, id: crypto.randomUUID() } as DiaryEntry)
      setFormData({
        ...formData,
        food: "",
        water: 0,
        notes: "",
        hasPooped: false,
        isShedding: false,
        calciumGiven: false,
        vitaminGiven: false,
        calciumD3Given: false,
        is_brumating: false,
        image_path: undefined
      })
      clearLocalPreviewUrl()
      setResolvedImageUrl(null)
      setUploadError(null)
    }
  }

  const ToggleBox = ({ label, icon, field, color }: { label: string, icon: string, field: ToggleField, color: string }) => (
    <button
      type="button"
      onClick={() => setFormData({ ...formData, [field]: !formData[field] })}
      className={`flex flex-col items-center justify-center p-3 rounded-[2rem] border-2 transition-all duration-300 min-h-[90px] ${
        formData[field] 
        ? `${color} border-transparent shadow-lg scale-105` 
        : "bg-white border-stone-100 text-stone-400 opacity-60 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
      }`}
    >
      <span className="text-2xl mb-1">{icon}</span>
      <span className="text-[9px] font-black uppercase tracking-tighter text-center leading-none">
        {label}
      </span>
    </button>
  )

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* PÄIVITETYT TERMIT TÄSSÄ */}
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        <ToggleBox label="Uloste" icon="💩" field="hasPooped" color="bg-orange-500 text-white" />
        <ToggleBox label="Takin vaihto" icon="🦎" field="isShedding" color="bg-blue-500 text-white" />
        <ToggleBox label="Kalsium" icon="🦴" field="calciumGiven" color="bg-yellow-400 text-stone-800" />
        <ToggleBox label="Vitamiini" icon="💊" field="vitaminGiven" color="bg-emerald-500 text-white" />
        <ToggleBox label="Kalsium D3" icon="☀️" field="calciumD3Given" color="bg-amber-500 text-white" />
        <ToggleBox label="Lepo" icon="❄️" field="is_brumating" color="bg-indigo-500 text-white" />
      </div>

      <div className="space-y-4">
        <div>
          <label className="text-[10px] font-black text-stone-400 uppercase ml-2 tracking-widest">Päivämäärä</label>
          <input 
            type="date" 
            value={formData.date}
            onChange={(e) => setFormData({...formData, date: e.target.value})}
            className="w-full bg-stone-50 border-none rounded-2xl p-4 text-stone-800 font-bold focus:ring-2 focus:ring-orange-200 transition-all outline-none dark:bg-stone-800 dark:text-stone-100"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-black text-stone-400 uppercase ml-2 tracking-widest">Ravinto</label>
          <input 
            placeholder="Esim. sirkkoja..." 
            value={formData.food}
            onChange={(e) => setFormData({...formData, food: e.target.value})}
            className="w-full bg-stone-50 border-none rounded-2xl p-4 placeholder:text-stone-300 focus:ring-2 focus:ring-orange-200 transition-all outline-none dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-black text-stone-400 uppercase ml-2 tracking-widest">Vesi (ml)</label>
          <input
            type="number"
            min={0}
            placeholder="Esim. 20"
            value={formData.water ?? ''}
            onChange={(e) => {
              const rawValue = e.target.value
              if (rawValue === "") {
                setFormData({ ...formData, water: undefined })
                return
              }

              const parsed = Number(rawValue)
              if (Number.isNaN(parsed)) {
                setFormData({ ...formData, water: undefined })
                return
              }

              setFormData({ ...formData, water: Math.max(0, parsed) })
            }}
            className="w-full bg-stone-50 border-none rounded-2xl p-4 placeholder:text-stone-300 focus:ring-2 focus:ring-orange-200 transition-all outline-none dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[10px] font-black text-stone-400 uppercase ml-2 tracking-widest">Paino (g)</label>
            <input 
              type="number" 
              value={formData.weight || ''}
              onChange={(e) => setFormData({...formData, weight: Number(e.target.value)})}
              className="w-full bg-stone-50 border-none rounded-2xl p-4 focus:ring-2 focus:ring-orange-200 transition-all outline-none dark:bg-stone-800 dark:text-stone-100"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-black text-stone-400 uppercase ml-2 tracking-widest">Pituus (cm)</label>
            <input 
              type="number" 
              value={formData.length || ''}
              onChange={(e) => setFormData({...formData, length: Number(e.target.value)})}
              className="w-full bg-stone-50 border-none rounded-2xl p-4 focus:ring-2 focus:ring-orange-200 transition-all outline-none dark:bg-stone-800 dark:text-stone-100"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-black text-stone-400 uppercase ml-2 tracking-widest">Muistiinpanot</label>
          <textarea 
            placeholder="Miten päivä sujui?" 
            value={formData.notes}
            onChange={(e) => setFormData({...formData, notes: e.target.value})}
            className="w-full bg-stone-50 border-none rounded-2xl p-4 h-28 placeholder:text-stone-300 focus:ring-2 focus:ring-orange-200 transition-all outline-none resize-none dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
          />
        </div>

        <div className="space-y-2">
          <label className="text-[10px] font-black text-stone-400 uppercase ml-2 tracking-widest">Kuva</label>
          <input
            type="file"
            accept="image/*"
            onChange={handleImageFileChange}
            disabled={isUploadingImage}
            className="block w-full text-xs text-stone-500 file:mr-4 file:rounded-full file:border-0 file:bg-orange-100 file:px-4 file:py-2 file:font-bold file:text-orange-700 hover:file:bg-orange-200 dark:text-stone-400 dark:file:bg-orange-900/40 dark:file:text-orange-200 dark:hover:file:bg-orange-900/60"
          />
          {isUploadingImage && (
            <p className="text-[10px] font-bold uppercase tracking-widest text-orange-500">
              Ladataan kuvaa Supabaseen...
            </p>
          )}
          {uploadError && (
            <p className="text-[10px] font-bold uppercase tracking-widest text-red-500">
              {uploadError}
            </p>
          )}
        </div>

        {resolvedImageUrl && (
          <div className="overflow-hidden rounded-2xl border border-stone-100 bg-stone-50 dark:border-stone-700 dark:bg-stone-800">
            <img
              src={resolvedImageUrl}
              alt="Kuvan esikatselu"
              className="h-52 w-full object-cover"
            />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2 pt-2">
        <button
          type="submit"
          disabled={isUploadingImage}
          className="w-full bg-orange-600 text-white font-black py-5 rounded-[2rem] shadow-xl shadow-orange-200 hover:bg-orange-700 active:scale-[0.98] transition-all uppercase tracking-widest text-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isUploadingImage ? "Ladataan kuva..." : editingEntry ? "Tallenna muutokset" : "Tallenna päivä"}
        </button>
        {onCancelEdit && (
          <button type="button" onClick={onCancelEdit} className="text-stone-400 text-[10px] font-black uppercase tracking-widest py-2 dark:text-stone-500">
            Peruuta
          </button>
        )}
      </div>
    </form>
  )
}
export default EntryForm