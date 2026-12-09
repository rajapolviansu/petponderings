import { getFoodPlaceholderKey } from "../i18n/foodPlaceholders"
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react"
import { DiaryEntry, displayWeightToGrams, gramsToDisplayWeight, getWeightUnit, PetSpecies, SPECIES_CARE_CATEGORIES } from "../types"
import { describeApiError, imagesApi } from "../apiClient"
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

type PendingImage = { id: string; file: File; url: string }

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
   * Images are handled differently for the two modes:
   * - Editing: the entry row already exists, so an image is uploaded straight
   *   away (POST /pets/:petId/entries/:entryId/images).
   * - New entry: there is no row to attach to yet, so the chosen files are only
   *   kept in the browser (`pendingImages`) and uploaded after the entry has
   *   been saved. Nothing is created on the server before the user presses save.
   */
  const imageInputRef = useRef<HTMLInputElement>(null)
  const entryIdRef = useRef(editingEntry?.id ?? crypto.randomUUID())
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([])
  const pendingImagesRef = useRef(pendingImages)
  pendingImagesRef.current = pendingImages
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
  /** Paths uploaded while editing in this session; deleted again if the user cancels. */
  const sessionUploadedPathsRef = useRef<string[]>([])

  const imagePaths = getEntryImagePaths(formData)
  const totalImageCount = imagePaths.length + pendingImages.length
  const isUploadingImage = uploadingCount > 0
  const canAddMoreImages = totalImageCount < MAX_ENTRY_IMAGES

  const cleanupSessionUploads = () => {
    const pendingPaths = [...sessionUploadedPathsRef.current]
    sessionUploadedPathsRef.current = []
    return petId ? removeStorageImagePaths(petId, entryIdRef.current, pendingPaths) : Promise.resolve()
  }

  useEffect(() => {
    return () => {
      void cleanupSessionUploads()
      pendingImagesRef.current.forEach((image) => URL.revokeObjectURL(image.url))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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

    const remainingSlots = MAX_ENTRY_IMAGES - totalImageCount

    if (remainingSlots <= 0) {
      setUploadError(t("entryForm.imageLimitPerEntry", { max: MAX_ENTRY_IMAGES }))
      event.target.value = ""
      return
    }

    const filesToAdd = files.slice(0, remainingSlots)
    if (files.length > remainingSlots) {
      setUploadError(
        remainingSlots === 1
          ? t("entryForm.imagesFitOne")
          : t("entryForm.imagesFitOther", { count: remainingSlots })
      )
    } else {
      setUploadError(null)
    }

    if (!editingEntry) {
      setPendingImages((current) => [
        ...current,
        ...filesToAdd.map((file) => ({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file) })),
      ])
      event.target.value = ""
      return
    }

    const uploadFiles = async () => {
      setUploadingCount((count) => count + filesToAdd.length)
      const uploadedPaths: string[] = []

      try {
        if (!petId) throw new Error(t("entryForm.selectPetBeforeImages"))

        for (const file of filesToAdd) {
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
        }
        const message = describeApiError(err, t("entryForm.imageUploadFailed"))
        console.error("Kuvan lataus epäonnistui:", message)
        setUploadError(message)
      } finally {
        setUploadingCount((count) => Math.max(0, count - filesToAdd.length))
        event.target.value = ""
      }
    }

    void uploadFiles()
  }

  const removePendingImage = (id: string) => {
    setPendingImages((current) => {
      current.filter((image) => image.id === id).forEach((image) => URL.revokeObjectURL(image.url))
      return current.filter((image) => image.id !== id)
    })
    setUploadError(null)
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

  /** Starts a fresh form after a successful "add", ready for another quick add. */
  const resetForNextEntry = () => {
    entryIdRef.current = crypto.randomUUID()
    initialImagePathsRef.current = []
    pendingImagesRef.current.forEach((image) => URL.revokeObjectURL(image.url))
    setPendingImages([])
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

  /**
   * Uploads the images chosen for a brand-new entry once it has been saved, then
   * updates the entry with the resulting paths. Runs after the form was reset
   * (and usually closed), so failures are reported with an alert.
   */
  const attachImagesToNewEntry = async (targetPetId: string, entry: DiaryEntry, files: File[]) => {
    const paths: string[] = []
    let anyFailed = false
    for (const file of files) {
      try {
        const { path } = await imagesApi.upload(targetPetId, entry.id, file)
        paths.push(path)
      } catch (err) {
        anyFailed = true
        console.error("Kuvan lataus epäonnistui:", describeApiError(err, t("entryForm.imageUploadFailed")))
      }
    }
    if (anyFailed) alert(t("entryForm.imageUploadFailed"))
    if (paths.length > 0) await onUpdate?.({ ...entry, image_paths: paths })
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (isUploadingImage) {
      alert(t("entryForm.imagesStillUploading"))
      return
    }

    const isUpdate = Boolean(editingEntry)
    const payload = { ...buildEntryPayload(isUpdate), id: entryIdRef.current }
    const savedPaths = getEntryImagePaths(payload)
    const removedSavedPaths = initialImagePathsRef.current.filter((path) => !savedPaths.includes(path))

    if (isUpdate && onUpdate) {
      const saved = (await onUpdate(payload as DiaryEntry)) !== false
      // A failed save (the callback returned false) leaves the form as-is so
      // the user can retry.
      if (!saved) return

      if (removedSavedPaths.length > 0 && petId) {
        await removeStorageImagePaths(petId, entryIdRef.current, removedSavedPaths)
      }
      sessionUploadedPathsRef.current = []
    } else if (onAdd) {
      const filesToUpload = pendingImages.map((image) => image.file)
      const saved = (await onAdd(payload as DiaryEntry)) !== false
      if (!saved) return

      resetForNextEntry()
      if (filesToUpload.length > 0 && petId) {
        void attachImagesToNewEntry(petId, payload as DiaryEntry, filesToUpload)
      }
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

  const isReptile = petSpecies === "lizard"
  const showLength = petSpecies !== "cat" && petSpecies !== "dog"
  const speciesCareCategories = SPECIES_CARE_CATEGORIES[petSpecies as PetSpecies] ?? []
  const weightUnit = getWeightUnit(petSpecies)
  const foodPlaceholderKey = getFoodPlaceholderKey(petSpecies)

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
            {t("entryForm.imagesLabel", { count: totalImageCount, max: MAX_ENTRY_IMAGES })}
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

        {pendingImages.length > 0 && (
          <div className="mt-4 grid grid-cols-3 gap-2">
            {pendingImages.map((image) => (
              <div key={image.id} className="relative overflow-hidden rounded-2xl border border-stone-100 bg-stone-50 dark:border-stone-700 dark:bg-stone-800">
                <img src={image.url} alt="" className="aspect-square w-full object-cover" />
                <button
                  type="button"
                  onClick={() => removePendingImage(image.id)}
                  aria-label={t("common.delete")}
                  className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-sm font-bold text-white"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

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
