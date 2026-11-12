import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react"
import { DiaryEntry, displayWeightToGrams, gramsToDisplayWeight, getWeightUnit, PetSpecies, SPECIES_CARE_CATEGORIES } from "../types"
import { describeApiError, entriesApi, imagesApi } from "../apiClient"
import EntryImages from "./EntryImages"
import { getEntryImagePaths, MAX_ENTRY_IMAGES } from "../utils/entryImages"
import { removeStorageImagePaths } from "../utils/resolveStorageImageUrl"
import { useOnlineStatus } from "../hooks/useOnlineStatus"
import { useTranslation } from "../i18n/useTranslation"
import { Glyph } from "./icons"

/**
 * `false` means the caller determined the save did not actually persist
 * (e.g. the API call failed) — anything else, including `void`/`undefined`
 * for callers that don't report status, is treated as success.
 */
type SaveResult = boolean | void

interface Props {
  onAdd?: (entry: DiaryEntry) => SaveResult | Promise<SaveResult>
  onUpdate?: (entry: DiaryEntry) => SaveResult | Promise<SaveResult>
  editingEntry?: DiaryEntry | null
  onCancelEdit?: () => void
  petId?: string
  petSpecies?: string
  recentFoods?: string[]
  onRemoveRecentFood?: (food: string) => void
}

type ToggleField = "hasPooped" | "isShedding" | "calciumGiven" | "vitaminGiven" | "calciumD3Given" | "is_brumating" | "medicationGiven"

const EntryForm = ({ onAdd, onUpdate, editingEntry, onCancelEdit, petId, petSpecies, recentFoods, onRemoveRecentFood }: Props) => {
  const { t } = useTranslation()
  const isOnline = useOnlineStatus()
  const [uploadingCount, setUploadingCount] = useState(0)
  const [uploadError, setUploadError] = useState<string | null>(null)
  /**
   * The image endpoints require an existing entry row (POST
   * /pets/:petId/entries/:entryId/images), but the UI lets images be attached
   * to a brand-new entry before it's ever saved. So a new entry's id is
   * generated up front, and the first image upload silently creates the row
   * early (see ensureEntryExists) — the final submit then updates that same
   * row instead of creating a second one.
   *
   * A plain ref (not state) on purpose: it's never rendered, and the unmount
   * cleanup effect below needs to read whatever id is *current* at close
   * time — a value captured by the effect's own closure at mount would go
   * stale the moment a quick-add reset regenerates it.
   */
  const imageInputRef = useRef<HTMLInputElement>(null)
  const entryIdRef = useRef(editingEntry?.id ?? crypto.randomUUID())
  const entryExistsRef = useRef(Boolean(editingEntry))
  const ensureEntryPromiseRef = useRef<Promise<void> | null>(null)
  const [formData, setFormData] = useState<Partial<DiaryEntry>>(
    editingEntry
      ? { ...editingEntry, image_paths: getEntryImagePaths(editingEntry), care_flags: { ...(editingEntry.care_flags ?? {}) } }
      : {
      date: new Date().toISOString().split('T')[0],
      food: "",
      water: 0,
      hasPooped: false,
      isShedding: false,
      calciumGiven: false,
      vitaminGiven: false,
      calciumD3Given: false,
      is_brumating: false,
      medicationGiven: false,
      medicationName: "",
      medicationDosage: "",
      weight: 0,
      length: 0,
      notes: "",
      mood: "Aktiivinen",
      image_paths: [],
      care_flags: {},
    }
  )

  const initialImagePathsRef = useRef(getEntryImagePaths(editingEntry || {}))
  const sessionUploadedPathsRef = useRef<string[]>([])
  /**
   * The pet the draft row and this session's uploads actually live under,
   * captured when the row is written rather than read back at cleanup time.
   *
   * `petId` is a prop and can change while this form stays mounted — App.tsx
   * renders it in the same position, so a reshuffle of the active pet (a
   * co-owner revoking access to it, say) re-renders rather than remounts it.
   * Neither the mount-time value nor the current one is reliably the right
   * cleanup target: a draft created before such a switch belongs to the old
   * pet, one created after it to the new. Only the value that was current when
   * the row was created identifies it.
   */
  const draftPetIdRef = useRef(petId)

  const imagePaths = getEntryImagePaths(formData)
  const isUploadingImage = uploadingCount > 0
  const canAddMoreImages = imagePaths.length < MAX_ENTRY_IMAGES

  const cleanupSessionUploads = () => {
    const pendingPaths = [...sessionUploadedPathsRef.current]
    const draftPetId = draftPetIdRef.current
    sessionUploadedPathsRef.current = []
    return draftPetId ? removeStorageImagePaths(draftPetId, entryIdRef.current, pendingPaths) : Promise.resolve()
  }

  useEffect(() => {
    return () => {
      void cleanupSessionUploads().then(() => {
        // A draft row created solely to attach images (see ensureEntryExists)
        // shouldn't survive the form closing without ever being fully
        // submitted — otherwise closing the "add entry" dialog after picking
        // a photo leaves a near-empty phantom entry behind. entryExistsRef
        // is only ever left `true` here for an entry this form instance
        // never finished saving: a successful save always resets it via
        // resetForNextEntry (see handleSubmit). Both ids come from refs, not
        // from this effect's mount-time closure, so this still targets the
        // right row after a reset regenerated the id — and after a `petId`
        // prop change, which would otherwise aim the delete at a pet the
        // draft was never created under (see draftPetIdRef).
        const draftPetId = draftPetIdRef.current
        if (!editingEntry && entryExistsRef.current && draftPetId) {
          void entriesApi.remove(draftPetId, entryIdRef.current).catch(() => {})
        }
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Creates the entry row early so the first image has something to attach to. No-op once it exists. */
  const ensureEntryExists = (): Promise<void> => {
    if (entryExistsRef.current) return Promise.resolve()
    if (!ensureEntryPromiseRef.current) {
      ensureEntryPromiseRef.current = (async () => {
        if (!petId) throw new Error(t("entryForm.selectPetBeforeImages"))
        await entriesApi.create(petId, { ...formData, id: entryIdRef.current } as DiaryEntry)
        // Pin the pet the row was created under, for the cleanup paths.
        draftPetIdRef.current = petId
        entryExistsRef.current = true
      })().catch((err) => {
        ensureEntryPromiseRef.current = null
        throw err
      })
    }
    return ensureEntryPromiseRef.current
  }

  const buildEntryPayload = (isUpdate = false): Partial<DiaryEntry> => {
    const { image_paths, image_path, ...rest } = formData
    void image_path
    const paths = (image_paths ?? imagePaths).map((path) => path.trim()).filter(Boolean).slice(0, MAX_ENTRY_IMAGES)

    if (paths.length > 0) {
      return { ...rest, image_paths: paths }
    }

    if (isUpdate && getEntryImagePaths(editingEntry || {}).length > 0) {
      return { ...rest, image_paths: [] }
    }

    return rest
  }

  const handleImageFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    if (files.length === 0) return

    const currentCount = getEntryImagePaths(formData).length
    const remainingSlots = MAX_ENTRY_IMAGES - currentCount

    if (remainingSlots <= 0) {
      setUploadError(t("entryForm.imageLimitPerEntry", { max: MAX_ENTRY_IMAGES }))
      event.target.value = ""
      return
    }

    const filesToUpload = files.slice(0, remainingSlots)
    if (files.length > remainingSlots) {
      setUploadError(
        remainingSlots === 1
          ? t("entryForm.imagesFitOne")
          : t("entryForm.imagesFitOther", { count: remainingSlots })
      )
    } else {
      setUploadError(null)
    }

    const uploadFiles = async () => {
      setUploadingCount((count) => count + filesToUpload.length)
      const uploadedPaths: string[] = []

      try {
        if (!petId) throw new Error(t("entryForm.selectPetBeforeImages"))

        await ensureEntryExists()

        for (const file of filesToUpload) {
          const { path } = await imagesApi.upload(petId, entryIdRef.current, file)
          uploadedPaths.push(path)
        }

        sessionUploadedPathsRef.current.push(...uploadedPaths)
        setFormData((current) => ({
          ...current,
          image_paths: [...getEntryImagePaths(current), ...uploadedPaths].slice(0, MAX_ENTRY_IMAGES)
        }))
      } catch (err) {
        if (uploadedPaths.length > 0 && petId) {
          await removeStorageImagePaths(petId, entryIdRef.current, uploadedPaths)
          sessionUploadedPathsRef.current = sessionUploadedPathsRef.current.filter(
            (path) => !uploadedPaths.includes(path)
          )
        }
        const message = describeApiError(err, t("entryForm.imageUploadFailed"))
        console.error("Kuvan lataus epäonnistui:", message)
        setUploadError(message)
      } finally {
        setUploadingCount((count) => Math.max(0, count - filesToUpload.length))
        event.target.value = ""
      }
    }

    void uploadFiles()
  }

  const removeImageAt = (index: number) => {
    const paths = getEntryImagePaths(formData)
    const removedPath = paths[index]
    if (!removedPath) return

    const isSessionUpload = sessionUploadedPathsRef.current.includes(removedPath)

    setFormData((current) => ({
      ...current,
      image_paths: getEntryImagePaths(current).filter((_, pathIndex) => pathIndex !== index)
    }))
    setUploadError(null)

    if (isSessionUpload && petId) {
      sessionUploadedPathsRef.current = sessionUploadedPathsRef.current.filter((path) => path !== removedPath)
      void removeStorageImagePaths(petId, entryIdRef.current, [removedPath])
    }
  }

  const handleCancelEdit = () => {
    void cleanupSessionUploads()
    onCancelEdit?.()
  }

  /**
   * Starts a fresh draft after a successful "add" — a new id so the next
   * image upload can't collide with the entry that was just saved, and
   * cleared fields/refs so this mounted form is ready for another quick add.
   */
  const resetForNextEntry = () => {
    entryIdRef.current = crypto.randomUUID()
    entryExistsRef.current = false
    ensureEntryPromiseRef.current = null
    initialImagePathsRef.current = []
    setFormData((current) => ({
      ...current,
      food: "",
      water: 0,
      weight: 0,
      length: 0,
      notes: "",
      hasPooped: false,
      isShedding: false,
      calciumGiven: false,
      vitaminGiven: false,
      calciumD3Given: false,
      is_brumating: false,
      medicationGiven: false,
      medicationName: "",
      medicationDosage: "",
      image_paths: [],
      care_flags: {},
    }))
    setUploadError(null)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (isUploadingImage) {
      alert(t("entryForm.imagesStillUploading"))
      return
    }

    // Once a draft was created for a not-yet-saved entry (first image upload,
    // see ensureEntryExists), the row already exists server-side — the final
    // save must PATCH it rather than POST a second row with the same id.
    const isUpdate = Boolean(editingEntry) || entryExistsRef.current
    const payload = { ...buildEntryPayload(isUpdate), id: entryIdRef.current }
    const savedPaths = getEntryImagePaths(payload)
    const removedSavedPaths = initialImagePathsRef.current.filter((path) => !savedPaths.includes(path))

    if (isUpdate && onUpdate) {
      const saved = (await onUpdate(payload as DiaryEntry)) !== false
      // A failed save (the callback returned false) leaves the form as-is so
      // the user can retry — resetting here would both discard what they
      // typed and, for a draft created only to hold an image, abandon a row
      // that never actually got the rest of its fields committed.
      if (!saved) return

      if (removedSavedPaths.length > 0 && petId) {
        await removeStorageImagePaths(petId, entryIdRef.current, removedSavedPaths)
      }
      sessionUploadedPathsRef.current = []
      if (!editingEntry) resetForNextEntry()
    } else if (onAdd) {
      const saved = (await onAdd(payload as DiaryEntry)) !== false
      if (!saved) return

      sessionUploadedPathsRef.current = []
      resetForNextEntry()
    }
  }

  const ToggleBox = ({ label, icon, field, color }: { label: string, icon: string, field: ToggleField, color: string }) => (
    <button
      type="button"
      onClick={() => setFormData({ ...formData, [field]: !formData[field] })}
      className={`flex flex-col items-center justify-center px-1 py-2.5 rounded-2xl border-2 transition-all duration-300 min-h-[60px] sm:min-h-[64px] sm:p-2 sm:rounded-[1.5rem] ${
        formData[field]
        ? `${color} border-transparent shadow-lg scale-105`
        : "bg-surface border-stone-100 text-stone-400 opacity-60 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
      }`}
    >
      <Glyph icon={icon} className="h-4 w-4 mb-0.5 sm:mb-1" />
      <span className="text-[8px] font-extrabold uppercase tracking-tighter text-center leading-none">
        {label}
      </span>
    </button>
  )

  const toggleCareFlag = (key: string) => {
    setFormData((current) => ({
      ...current,
      care_flags: { ...(current.care_flags ?? {}), [key]: !(current.care_flags ?? {})[key] }
    }))
  }

  const CareFlagToggle = ({ label, icon, flagKey, color }: { label: string, icon: string, flagKey: string, color: string }) => (
    <button
      type="button"
      onClick={() => toggleCareFlag(flagKey)}
      className={`flex flex-col items-center justify-center px-1 py-2.5 rounded-2xl border-2 transition-all duration-300 min-h-[60px] sm:min-h-[64px] sm:p-2 sm:rounded-[1.5rem] ${
        formData.care_flags?.[flagKey]
        ? `${color} border-transparent shadow-lg scale-105`
        : "bg-surface border-stone-100 text-stone-400 opacity-60 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
      }`}
    >
      <Glyph icon={icon} className="h-4 w-4 mb-0.5 sm:mb-1" />
      <span className="text-[8px] font-extrabold uppercase tracking-tighter text-center leading-none">
        {label}
      </span>
    </button>
  )

  const isReptile = petSpecies === "lizard" || petSpecies === "snake"
  const showLength = petSpecies !== "cat" && petSpecies !== "dog"
  const speciesCareCategories = SPECIES_CARE_CATEGORIES[petSpecies as PetSpecies] ?? []
  const weightUnit = getWeightUnit(petSpecies)
  const foodPlaceholderKey =
    petSpecies === "cat" ? "entryForm.foodPlaceholderCat"
    : petSpecies === "dog" ? "entryForm.foodPlaceholderDog"
    : "entryForm.foodPlaceholder"

  return (
    <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 sm:gap-2">
        <ToggleBox label={t("tags.poop")} icon="💩" field="hasPooped" color="bg-orange-500 text-white" />
        {isReptile && <ToggleBox label={t("tags.shed")} icon="🦎" field="isShedding" color="bg-blue-500 text-white" />}
        {isReptile && <ToggleBox label={t("tags.calcium")} icon="🦴" field="calciumGiven" color="bg-yellow-400 text-stone-800" />}
        {isReptile && <ToggleBox label={t("tags.vitamin")} icon="💊" field="vitaminGiven" color="bg-emerald-500 text-white" />}
        {isReptile && <ToggleBox label={t("tags.calciumD3")} icon="☀️" field="calciumD3Given" color="bg-amber-500 text-white" />}
        {isReptile && <ToggleBox label={t("tags.brumating")} icon="❄️" field="is_brumating" color="bg-indigo-500 text-white" />}
        <ToggleBox label={t("tags.medication")} icon="💉" field="medicationGiven" color="bg-rose-500 text-white" />
        {speciesCareCategories.map((category) => (
          <CareFlagToggle
            key={category.key}
            label={t(category.labelKey)}
            icon={category.icon}
            flagKey={category.key}
            color={category.color}
          />
        ))}
      </div>

      {formData.medicationGiven && (
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[10px] font-extrabold text-stone-400 uppercase ml-2 tracking-widest">{t("entryForm.medicationLabel")}</label>
            <input
              placeholder={t("entryForm.medicationPlaceholder")}
              value={formData.medicationName ?? ""}
              onChange={(e) => setFormData({ ...formData, medicationName: e.target.value })}
              className="w-full bg-stone-50 border-none rounded-xl px-4 py-2.5 sm:rounded-2xl sm:p-4 placeholder:text-stone-500 focus:ring-2 focus:ring-orange-500 transition-all outline-none dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-extrabold text-stone-400 uppercase ml-2 tracking-widest">{t("entryForm.dosageLabel")}</label>
            <input
              placeholder={t("entryForm.dosagePlaceholder")}
              value={formData.medicationDosage ?? ""}
              onChange={(e) => setFormData({ ...formData, medicationDosage: e.target.value })}
              className="w-full bg-stone-50 border-none rounded-xl px-4 py-2.5 sm:rounded-2xl sm:p-4 placeholder:text-stone-500 focus:ring-2 focus:ring-orange-500 transition-all outline-none dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
            />
          </div>
        </div>
      )}

      <div className="space-y-3 sm:space-y-4">
        <div>
          <label className="text-[10px] font-extrabold text-stone-400 uppercase ml-2 tracking-widest">{t("entryForm.dateLabel")}</label>
          <input 
            type="date" 
            value={formData.date}
            onChange={(e) => setFormData({...formData, date: e.target.value})}
            className="w-full bg-stone-50 border-none rounded-xl px-4 py-2.5 sm:rounded-2xl sm:p-4 text-stone-800 font-bold focus:ring-2 focus:ring-orange-500 transition-all outline-none dark:bg-stone-800 dark:text-stone-100"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-extrabold text-stone-400 uppercase ml-2 tracking-widest">{t("entryForm.foodLabel")}</label>
          {recentFoods && recentFoods.length > 0 && (
            <div className="flex flex-wrap gap-2 px-1 pb-1" aria-label={t("entryForm.recentFoodsLabel")}>
              {recentFoods.map((foodOption) => {
                const selected = formData.food === foodOption
                return (
                  <div
                    key={foodOption}
                    className={`flex items-center rounded-full text-xs font-bold transition-all ${
                      selected
                        ? "bg-orange-500 text-white"
                        : "bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-300"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, food: foodOption })}
                      className={`py-1.5 rounded-full ${onRemoveRecentFood ? "pl-3 pr-1" : "px-3"}`}
                    >
                      {foodOption}
                    </button>
                    {onRemoveRecentFood && (
                      <button
                        type="button"
                        aria-label={t("entryForm.removeRecentFood", { food: foodOption })}
                        onClick={() => onRemoveRecentFood(foodOption)}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-base leading-none opacity-70 hover:opacity-100"
                      >
                        <span aria-hidden="true">×</span>
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
          <input
            placeholder={t(foodPlaceholderKey)}
            value={formData.food}
            onChange={(e) => setFormData({...formData, food: e.target.value})}
            className="w-full bg-stone-50 border-none rounded-xl px-4 py-2.5 sm:rounded-2xl sm:p-4 placeholder:text-stone-500 focus:ring-2 focus:ring-orange-500 transition-all outline-none dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
          />
        </div>

        {isReptile && (
          <div className="space-y-1">
            <label className="text-[10px] font-extrabold text-stone-400 uppercase ml-2 tracking-widest">{t("entryForm.waterLabel")}</label>
            <input
              type="number"
              min={0}
              placeholder={t("entryForm.waterPlaceholder")}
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
              className="w-full bg-stone-50 border-none rounded-xl px-4 py-2.5 sm:rounded-2xl sm:p-4 placeholder:text-stone-500 focus:ring-2 focus:ring-orange-500 transition-all outline-none dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
            />
          </div>
        )}

        <div className={showLength ? "grid grid-cols-2 gap-4" : "grid grid-cols-1 gap-4"}>
          <div className="space-y-1">
            <label className="text-[10px] font-extrabold text-stone-400 uppercase ml-2 tracking-widest">{t("entryForm.weightLabel", { unit: weightUnit })}</label>
            <input
              type="number"
              step="any"
              value={formData.weight ? gramsToDisplayWeight(formData.weight, weightUnit) : ''}
              onChange={(e) => setFormData({...formData, weight: displayWeightToGrams(Number(e.target.value), weightUnit)})}
              className="w-full bg-stone-50 border-none rounded-xl px-4 py-2.5 sm:rounded-2xl sm:p-4 focus:ring-2 focus:ring-orange-500 transition-all outline-none dark:bg-stone-800 dark:text-stone-100"
            />
          </div>
          {showLength && (
            <div className="space-y-1">
              <label className="text-[10px] font-extrabold text-stone-400 uppercase ml-2 tracking-widest">{t("entryForm.lengthLabel")}</label>
              <input
                type="number"
                value={formData.length || ''}
                onChange={(e) => setFormData({...formData, length: Number(e.target.value)})}
                className="w-full bg-stone-50 border-none rounded-xl px-4 py-2.5 sm:rounded-2xl sm:p-4 focus:ring-2 focus:ring-orange-500 transition-all outline-none dark:bg-stone-800 dark:text-stone-100"
              />
            </div>
          )}
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-extrabold text-stone-400 uppercase ml-2 tracking-widest">{t("entryForm.notesLabel")}</label>
          <textarea
            placeholder={t("entryForm.notesPlaceholder")}
            value={formData.notes}
            onChange={(e) => setFormData({...formData, notes: e.target.value})}
            className="w-full bg-stone-50 border-none rounded-xl px-4 py-2.5 sm:rounded-2xl sm:p-4 h-20 sm:h-28 placeholder:text-stone-500 focus:ring-2 focus:ring-orange-500 transition-all outline-none resize-none dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
          />
        </div>

        <div className="space-y-2">
          <label className="text-[10px] font-extrabold text-stone-400 uppercase ml-2 tracking-widest">
            {t("entryForm.imagesLabel", { count: imagePaths.length, max: MAX_ENTRY_IMAGES })}
          </label>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleImageFileChange}
            disabled={isUploadingImage || !canAddMoreImages || !isOnline}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            disabled={isUploadingImage || !canAddMoreImages || !isOnline}
            className="rounded-full bg-orange-100 px-4 py-2 text-xs font-bold text-orange-700 transition hover:bg-orange-200 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-orange-900/40 dark:text-orange-200 dark:hover:bg-orange-900/60"
          >
            {t("entryForm.addImages")}
          </button>
          {!isOnline && (
            <p className="text-[10px] font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">
              {t("entryForm.imagesOfflineNotice")}
            </p>
          )}
          {isOnline && !canAddMoreImages && (
            <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
              {t("entryForm.imageQuotaFull", { max: MAX_ENTRY_IMAGES })}
            </p>
          )}
          {isUploadingImage && (
            <p className="text-[10px] font-bold uppercase tracking-widest text-orange-500">
              {t("entryForm.uploadingImages")}
            </p>
          )}
          {uploadError && (
            <p className="text-[10px] font-bold uppercase tracking-widest text-red-500">
              {uploadError}
            </p>
          )}
        </div>

        {imagePaths.length > 0 && (
          <EntryImages
            storagePaths={imagePaths}
            date={formData.date}
            onRemove={removeImageAt}
          />
        )}
      </div>

      <div className="flex flex-row gap-3 pt-2">
        <button
          type="submit"
          disabled={isUploadingImage}
          className="flex-1 min-w-0 bg-orange-600 text-white font-extrabold py-4 sm:py-5 px-3 rounded-[2rem] shadow-xl shadow-orange-200 hover:bg-orange-700 active:scale-[0.98] transition-all uppercase tracking-wider text-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isUploadingImage ? t("entryForm.uploadingImages") : editingEntry ? t("entryForm.saveChanges") : t("entryForm.saveEntry")}
        </button>
        {onCancelEdit && (
          <button type="button" onClick={handleCancelEdit} className="flex-1 min-w-0 bg-stone-100 text-stone-600 border border-stone-200 font-extrabold py-4 sm:py-5 px-3 rounded-[2rem] hover:bg-stone-200 active:scale-[0.98] transition-all uppercase tracking-wider text-sm dark:bg-stone-800 dark:text-stone-200 dark:border-stone-700 dark:hover:bg-stone-700">
            {t("common.cancel")}
          </button>
        )}
      </div>
    </form>
  )
}
export default EntryForm
