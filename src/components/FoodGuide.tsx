import { useEffect, useState } from "react"
import { supabase } from "../supabaseClient"

interface FoodGuideRecord {
  pet_id?: string
  user_id: string
  content: string
  food_lists: unknown
  updated_at: string
}

type FoodGuideSchemaMode = "pet" | "user"

interface FoodGuideError {
  code?: string
  message?: string
}

interface Props {
  userId: string
  petId: string | null
  petName?: string | null
}

const createDefaultGuide = (petName?: string | null) => `Ruokaopas: ${petName?.trim() || "lemmikki"}

- Hyönteisiä 3-5 kertaa viikossa
- Tuoretta salaattia päivittäin
- Kalsiumlisä 2-3 kertaa viikossa
- Vitamiinit 1 kerran viikossa

Kirjaa alle omat tarkemmat ohjeet ja annosmäärät.`

const isMissingPetScopedFoodGuideColumn = (error: FoodGuideError | null | undefined) => {
  const message = error?.message?.toLowerCase() ?? ""
  const code = error?.code?.toLowerCase() ?? ""

  return (
    message.includes("pet_id") &&
    (message.includes("food_guide") || message.includes("schema cache") || code === "42703" || code === "pgrst204")
  )
}

interface FoodItem {
  id: string
  name: string
  info: string
}

type FoodCategory = "safe" | "treats" | "danger"
type FoodLists = Record<FoodCategory, FoodItem[]>

const DEFAULT_FOOD_DATA: FoodLists = {
  safe: [
    { id: "safe-1", name: "Rucola & Vuonankaali", info: "Hyvä perusruoka" },
    { id: "safe-2", name: "Voikukanlehdet", info: "Erinomaista (pese hyvin)" },
    { id: "safe-3", name: "Kesäkurpitsa", info: "Hyvää vaihtelua" },
    { id: "safe-4", name: "Porkkana", info: "Vain silloin tällöin (A-vitamiini)" },
    { id: "safe-5", name: "Paprika", info: "Hyvä vitamiinien lähde" }
  ],
  treats: [
    { id: "treats-1", name: "Mansikka & Mustikka", info: "Sokeria, vain herkkuna" },
    { id: "treats-2", name: "Banaani", info: "Hyvin harvoin" },
    { id: "treats-3", name: "Omena", info: "Kuorittuna ja siemenettömänä" }
  ],
  danger: [
    { id: "danger-1", name: "Sipulikasvit", info: "MYRKYLLISTÄ" },
    { id: "danger-2", name: "Sitrushedelmät", info: "Liian hapanta mahalle" },
    { id: "danger-3", name: "Avokado", info: "ERITTÄIN MYRKYLLISTÄ" },
    { id: "danger-4", name: "Jäävuorisalaatti", info: "Vain vettä, ei ravintoa" },
    { id: "danger-5", name: "Raparperi", info: "MYRKYLLISTÄ" }
  ]
}

const CATEGORY_META: Record<
  FoodCategory,
  { title: string; emoji: string; cardClass: string; badgeClass: string; darkCardClass: string; darkBadgeClass: string }
> = {
  safe: {
    title: "Turvalliset",
    emoji: "✅",
    cardClass: "border-emerald-200 bg-emerald-50/60",
    badgeClass: "bg-emerald-100 text-emerald-800",
    darkCardClass: "dark:border-emerald-800/70 dark:bg-emerald-950/35",
    darkBadgeClass: "dark:bg-emerald-900/70 dark:text-emerald-200"
  },
  treats: {
    title: "Herkut",
    emoji: "🍓",
    cardClass: "border-amber-200 bg-amber-50/60",
    badgeClass: "bg-amber-100 text-amber-800",
    darkCardClass: "dark:border-amber-800/70 dark:bg-amber-950/35",
    darkBadgeClass: "dark:bg-amber-900/70 dark:text-amber-200"
  },
  danger: {
    title: "Vältä",
    emoji: "⛔",
    cardClass: "border-rose-200 bg-rose-50/60",
    badgeClass: "bg-rose-100 text-rose-800",
    darkCardClass: "dark:border-rose-800/70 dark:bg-rose-950/35",
    darkBadgeClass: "dark:bg-rose-900/70 dark:text-rose-200"
  }
}

const categoryOrder: FoodCategory[] = ["safe", "treats", "danger"]

const cloneFoodLists = (lists: FoodLists): FoodLists => ({
  safe: lists.safe.map((item) => ({ ...item })),
  treats: lists.treats.map((item) => ({ ...item })),
  danger: lists.danger.map((item) => ({ ...item }))
})

const createFoodId = (category: FoodCategory) => `${category}-${Date.now()}-${Math.floor(Math.random() * 100000)}`

const parseFoodLists = (value: unknown): FoodLists => {
  if (!value || typeof value !== "object") {
    return cloneFoodLists(DEFAULT_FOOD_DATA)
  }

  const parsed = value as Partial<Record<FoodCategory, unknown>>

  return {
    safe: Array.isArray(parsed.safe)
      ? parsed.safe
          .map((item, index) => {
            if (!item || typeof item !== "object") return null
            const candidate = item as Partial<FoodItem>
            const name = typeof candidate.name === "string" ? candidate.name.trim() : ""
            const info = typeof candidate.info === "string" ? candidate.info.trim() : ""
            if (!name) return null
            return {
              id:
                typeof candidate.id === "string" && candidate.id.trim()
                  ? candidate.id
                  : `safe-${index + 1}`,
              name,
              info
            }
          })
          .filter((item): item is FoodItem => Boolean(item))
      : cloneFoodLists(DEFAULT_FOOD_DATA).safe,
    treats: Array.isArray(parsed.treats)
      ? parsed.treats
          .map((item, index) => {
            if (!item || typeof item !== "object") return null
            const candidate = item as Partial<FoodItem>
            const name = typeof candidate.name === "string" ? candidate.name.trim() : ""
            const info = typeof candidate.info === "string" ? candidate.info.trim() : ""
            if (!name) return null
            return {
              id:
                typeof candidate.id === "string" && candidate.id.trim()
                  ? candidate.id
                  : `treats-${index + 1}`,
              name,
              info
            }
          })
          .filter((item): item is FoodItem => Boolean(item))
      : cloneFoodLists(DEFAULT_FOOD_DATA).treats,
    danger: Array.isArray(parsed.danger)
      ? parsed.danger
          .map((item, index) => {
            if (!item || typeof item !== "object") return null
            const candidate = item as Partial<FoodItem>
            const name = typeof candidate.name === "string" ? candidate.name.trim() : ""
            const info = typeof candidate.info === "string" ? candidate.info.trim() : ""
            if (!name) return null
            return {
              id:
                typeof candidate.id === "string" && candidate.id.trim()
                  ? candidate.id
                  : `danger-${index + 1}`,
              name,
              info
            }
          })
          .filter((item): item is FoodItem => Boolean(item))
      : cloneFoodLists(DEFAULT_FOOD_DATA).danger
  }
}

const FoodGuide = ({ userId, petId, petName }: Props) => {
  const defaultGuide = createDefaultGuide(petName)
  const [guideText, setGuideText] = useState("")
  const [draftText, setDraftText] = useState("")
  const [foodLists, setFoodLists] = useState<FoodLists>(cloneFoodLists(DEFAULT_FOOD_DATA))
  const [foodDraft, setFoodDraft] = useState<FoodLists>(cloneFoodLists(DEFAULT_FOOD_DATA))
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isFoodSaving, setIsFoodSaving] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [isFoodEditing, setIsFoodEditing] = useState(false)
  const [foodGuideSchemaMode, setFoodGuideSchemaMode] = useState<FoodGuideSchemaMode>("pet")
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let isMounted = true
    let foodGuideChannel: ReturnType<typeof supabase.channel> | null = null

    const loadGuide = async (): Promise<FoodGuideSchemaMode | null> => {
      if (!petId) {
        setGuideText(defaultGuide)
        setDraftText(defaultGuide)
        setFoodLists(cloneFoodLists(DEFAULT_FOOD_DATA))
        setFoodDraft(cloneFoodLists(DEFAULT_FOOD_DATA))
        setUpdatedAt(null)
        setIsEditing(false)
        setIsFoodEditing(false)
        setFoodGuideSchemaMode("pet")
        setError(null)
        setIsLoading(false)
        return null
      }

      setIsLoading(true)
      setError(null)

      let schemaMode: FoodGuideSchemaMode = "pet"
      let { data, error: fetchError } = await supabase
        .from("food_guide")
        .select("pet_id, user_id, content, food_lists, updated_at")
        .eq("pet_id", petId)
        .maybeSingle<FoodGuideRecord>()

      if (!isMounted) return null

      if (fetchError && isMissingPetScopedFoodGuideColumn(fetchError)) {
        schemaMode = "user"
        const legacyResponse = await supabase
          .from("food_guide")
          .select("user_id, content, food_lists, updated_at")
          .eq("user_id", userId)
          .maybeSingle<FoodGuideRecord>()

        if (!isMounted) return null

        data = legacyResponse.data
        fetchError = legacyResponse.error
      }

      if (fetchError) {
        setError(fetchError.message || "Ruokaoppaan haku epäonnistui.")
        setGuideText(defaultGuide)
        setDraftText(defaultGuide)
        setFoodLists(cloneFoodLists(DEFAULT_FOOD_DATA))
        setFoodDraft(cloneFoodLists(DEFAULT_FOOD_DATA))
        setUpdatedAt(null)
        setIsEditing(false)
        setIsFoodEditing(false)
        setIsLoading(false)
        return null
      }

      const content = data?.content?.trim() ? data.content : defaultGuide
      const parsedFoodLists = parseFoodLists(data?.food_lists)
      setFoodGuideSchemaMode(schemaMode)
      setGuideText(content)
      setDraftText(content)
      setFoodLists(parsedFoodLists)
      setFoodDraft(cloneFoodLists(parsedFoodLists))
      setUpdatedAt(data?.updated_at || null)
      setIsEditing(false)
      setIsFoodEditing(false)
      setIsLoading(false)
      return schemaMode
    }

    if (!petId) {
      void loadGuide()
      return () => {
        isMounted = false
      }
    }

    void loadGuide().then((schemaMode) => {
      if (!isMounted || !schemaMode) return

      const filter = schemaMode === "pet" ? `pet_id=eq.${petId}` : `user_id=eq.${userId}`
      foodGuideChannel = supabase
        .channel(`food-guide:${schemaMode}:${schemaMode === "pet" ? petId : userId}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "food_guide", filter }, () => {
          void loadGuide()
        })
        .subscribe()
    })

    return () => {
      isMounted = false
      if (foodGuideChannel) {
        void supabase.removeChannel(foodGuideChannel)
      }
    }
  }, [defaultGuide, petId, userId])

  const saveLegacyFoodGuide = (content: string, lists: FoodLists, updatedAtIso: string) =>
    supabase.from("food_guide").upsert(
      {
        user_id: userId,
        content,
        food_lists: lists,
        updated_at: updatedAtIso
      },
      { onConflict: "user_id" }
    )

  const saveFoodGuide = async (activePetId: string, content: string, lists: FoodLists, updatedAtIso: string) => {
    if (foodGuideSchemaMode === "user") {
      return saveLegacyFoodGuide(content, lists, updatedAtIso)
    }

    const response = await supabase.from("food_guide").upsert(
      {
        pet_id: activePetId,
        user_id: userId,
        content,
        food_lists: lists,
        updated_at: updatedAtIso
      },
      { onConflict: "pet_id" }
    )

    if (response.error && isMissingPetScopedFoodGuideColumn(response.error)) {
      setFoodGuideSchemaMode("user")
      return saveLegacyFoodGuide(content, lists, updatedAtIso)
    }

    return response
  }

  const handleSave = async () => {
    if (!petId) {
      setError("Valitse lemmikki ennen ruokaoppaan tallentamista.")
      return
    }

    setIsSaving(true)
    setError(null)

    const payloadText = draftText.trim() ? draftText : defaultGuide
    const now = new Date().toISOString()

    const { error: saveError } = await saveFoodGuide(petId, payloadText, foodLists, now)

    if (saveError) {
      setError(saveError.message || "Ruokaoppaan tallennus epäonnistui.")
      setIsSaving(false)
      return
    }

    setGuideText(payloadText)
    setUpdatedAt(now)
    setIsEditing(false)
    setIsSaving(false)
  }

  const handleFoodChange = (category: FoodCategory, index: number, field: "name" | "info", value: string) => {
    setFoodDraft((previous) => ({
      ...previous,
      [category]: previous[category].map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [field]: value
            }
          : item
      )
    }))
  }

  const handleFoodAdd = (category: FoodCategory) => {
    setFoodDraft((previous) => ({
      ...previous,
      [category]: [
        ...previous[category],
        {
          id: createFoodId(category),
          name: "",
          info: ""
        }
      ]
    }))
  }

  const handleFoodRemove = (category: FoodCategory, index: number) => {
    setFoodDraft((previous) => ({
      ...previous,
      [category]: previous[category].filter((_, itemIndex) => itemIndex !== index)
    }))
  }

  const handleFoodSave = async () => {
    if (!petId) {
      setError("Valitse lemmikki ennen ruokalistojen tallentamista.")
      return
    }

    setIsFoodSaving(true)
    setError(null)

    const sanitized: FoodLists = {
      safe: foodDraft.safe
        .map((item) => ({ ...item, name: item.name.trim(), info: item.info.trim() }))
        .filter((item) => item.name),
      treats: foodDraft.treats
        .map((item) => ({ ...item, name: item.name.trim(), info: item.info.trim() }))
        .filter((item) => item.name),
      danger: foodDraft.danger
        .map((item) => ({ ...item, name: item.name.trim(), info: item.info.trim() }))
        .filter((item) => item.name)
    }

    const now = new Date().toISOString()
    const { error: saveError } = await saveFoodGuide(petId, guideText || defaultGuide, sanitized, now)

    if (saveError) {
      setError(saveError.message || "Ruokalistojen tallennus epäonnistui.")
      setIsFoodSaving(false)
      return
    }

    setFoodLists(cloneFoodLists(sanitized))
    setFoodDraft(cloneFoodLists(sanitized))
    setUpdatedAt(now)
    setIsFoodEditing(false)
    setIsFoodSaving(false)
  }

  const updatedLabel = updatedAt
    ? new Date(updatedAt).toLocaleString("fi-FI", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      })
    : null

  if (!petId) {
    return (
      <div className="rounded-[2rem] border border-stone-200 bg-white p-5 shadow-sm sm:p-6 dark:border-stone-700 dark:bg-stone-900">
        <h3 className="text-sm font-black uppercase tracking-[0.15em] text-stone-700 dark:text-stone-100">Ruokaopas</h3>
        <p className="mt-2 rounded-2xl bg-stone-50 px-4 py-6 text-sm text-stone-500 dark:bg-stone-800 dark:text-stone-300">
          Valitse tai luo lemmikki, jotta voit avata sen omistajien yhteisen ruokaoppaan.
        </p>
      </div>
    )
  }

  return (
    <div className="rounded-[2rem] border border-stone-200 bg-white p-5 shadow-sm sm:p-6 dark:border-stone-700 dark:bg-stone-900">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-black uppercase tracking-[0.15em] text-stone-700 dark:text-stone-100">Ruokaopas</h3>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            Muokkaa valitun lemmikin ruokintaohjetta. Kaikki omistajat näkevät muutokset.
          </p>
        </div>
        {!isEditing ? (
          <button
            type="button"
            onClick={() => {
              setDraftText(guideText || defaultGuide)
              setIsEditing(true)
            }}
            className="rounded-xl bg-stone-100 px-3 py-2 text-[11px] font-black uppercase tracking-wider text-stone-700 transition hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-100 dark:hover:bg-stone-700"
          >
            Muokkaa
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraftText(guideText || defaultGuide)
              setIsEditing(false)
              setError(null)
            }}
            className="rounded-xl bg-stone-100 px-3 py-2 text-[11px] font-black uppercase tracking-wider text-stone-700 transition hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-100 dark:hover:bg-stone-700"
          >
            Peruuta
          </button>
        )}
      </div>

      {isLoading ? (
        <p className="rounded-2xl bg-stone-50 px-4 py-6 text-sm text-stone-500 dark:bg-stone-800 dark:text-stone-300">Haetaan ruokaopasta...</p>
      ) : isEditing ? (
        <div className="space-y-3">
          <textarea
            value={draftText}
            onChange={(event) => setDraftText(event.target.value)}
            className="h-56 w-full resize-y rounded-2xl border border-stone-200 bg-stone-50 p-4 text-sm text-stone-700 outline-none ring-orange-200 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-orange-300"
            >
              {isSaving ? "Tallennetaan..." : "Tallenna ruokaopas"}
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-stone-100 bg-stone-50 p-4 dark:border-stone-700 dark:bg-stone-800">
          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-stone-700 dark:text-stone-100">{guideText || defaultGuide}</pre>
        </div>
      )}

      {error && <p className="mt-3 text-xs font-semibold text-red-500">{error}</p>}
      {updatedLabel && !isEditing && (
        <p className="mt-3 text-[11px] font-medium text-stone-400 dark:text-stone-500">Viimeksi päivitetty: {updatedLabel}</p>
      )}

      <div className="mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Nopea muistilista turvallisista ruoista, herkuista ja vältettävistä ruoka-aineista.
          </p>
          {!isFoodEditing ? (
            <button
              type="button"
              onClick={() => {
                setFoodDraft(cloneFoodLists(foodLists))
                setIsFoodEditing(true)
                setError(null)
              }}
              className="rounded-xl bg-stone-100 px-3 py-2 text-[11px] font-black uppercase tracking-wider text-stone-700 transition hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-100 dark:hover:bg-stone-700"
            >
              Muokkaa listoja
            </button>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleFoodSave}
                disabled={isFoodSaving}
                className="rounded-xl bg-orange-600 px-3 py-2 text-[11px] font-black uppercase tracking-wider text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-orange-300"
              >
                {isFoodSaving ? "Tallennetaan..." : "Tallenna listat"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setFoodDraft(cloneFoodLists(foodLists))
                  setIsFoodEditing(false)
                  setError(null)
                }}
                className="rounded-xl bg-stone-100 px-3 py-2 text-[11px] font-black uppercase tracking-wider text-stone-700 transition hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-100 dark:hover:bg-stone-700"
              >
                Peruuta
              </button>
            </div>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {categoryOrder.map((category) => {
            const meta = CATEGORY_META[category]
            const foods = isFoodEditing ? foodDraft[category] : foodLists[category]

            return (
              <article key={category} className={`rounded-2xl border p-4 ${meta.cardClass} ${meta.darkCardClass}`}>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em] ${meta.badgeClass} ${meta.darkBadgeClass}`}
                >
                  <span className="mr-1">{meta.emoji}</span>
                  {meta.title}
                </span>

                <ul className="mt-3 space-y-2">
                  {isFoodEditing ? (
                    <>
                      {foods.map((item, index) => (
                        <li key={item.id} className="space-y-1 rounded-xl bg-white/70 p-2 dark:bg-stone-900/60">
                          <input
                            type="text"
                            value={item.name}
                            onChange={(event) => handleFoodChange(category, index, "name", event.target.value)}
                            placeholder="Ruoka-aine"
                            className="w-full rounded-lg border border-stone-200 bg-white px-2 py-1 text-sm text-stone-800 outline-none ring-orange-200 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
                          />
                          <div className="flex gap-1">
                            <input
                              type="text"
                              value={item.info}
                              onChange={(event) => handleFoodChange(category, index, "info", event.target.value)}
                              placeholder="Lisätieto"
                              className="w-full rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs text-stone-700 outline-none ring-orange-200 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
                            />
                            <button
                              type="button"
                              onClick={() => handleFoodRemove(category, index)}
                              className="rounded-lg bg-stone-200 px-2 py-1 text-[10px] font-black uppercase tracking-wide text-stone-700 transition hover:bg-stone-300 dark:bg-stone-700 dark:text-stone-200 dark:hover:bg-stone-600"
                            >
                              Poista
                            </button>
                          </div>
                        </li>
                      ))}
                      <li>
                        <button
                          type="button"
                          onClick={() => handleFoodAdd(category)}
                          className="w-full rounded-lg border border-dashed border-stone-300 bg-white/80 px-2 py-1 text-[11px] font-black uppercase tracking-wide text-stone-600 transition hover:bg-white dark:border-stone-600 dark:bg-stone-900/70 dark:text-stone-300 dark:hover:bg-stone-800"
                        >
                          + Lisää rivi
                        </button>
                      </li>
                    </>
                  ) : (
                    foods.map((item) => (
                      <li key={item.id}>
                        <p className="text-sm font-semibold text-stone-800 dark:text-stone-100">{item.name}</p>
                        <p className="text-xs text-stone-600 dark:text-stone-300">{item.info}</p>
                      </li>
                    ))
                  )}
                </ul>
              </article>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default FoodGuide
