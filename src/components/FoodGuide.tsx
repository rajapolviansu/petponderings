import { useEffect, useState } from "react"
import { supabase } from "../supabaseClient"

interface FoodGuideRecord {
  user_id: string
  content: string
  updated_at: string
}

interface Props {
  userId: string
}

const DEFAULT_GUIDE = `Aamoksen ruokaopas

- Hyönteisiä 3-5 kertaa viikossa
- Tuoretta salaattia päivittäin
- Kalsiumlisä 2-3 kertaa viikossa
- Vitamiinit 1 kerran viikossa

Kirjaa alle omat tarkemmat ohjeet ja annosmäärät.`

const FOOD_DATA = {
  safe: [
    { name: "Rucola & Vuonankaali", info: "Hyvä perusruoka" },
    { name: "Voikukanlehdet", info: "Erinomaista (pese hyvin)" },
    { name: "Kesäkurpitsa", info: "Hyvää vaihtelua" },
    { name: "Porkkana", info: "Vain silloin tällöin (A-vitamiini)" },
    { name: "Paprika", info: "Hyvä vitamiinien lähde" }
  ],
  treats: [
    { name: "Mansikka & Mustikka", info: "Sokeria, vain herkkuna" },
    { name: "Banaani", info: "Hyvin harvoin" },
    { name: "Omena", info: "Kuorittuna ja siemenettömänä" }
  ],
  danger: [
    { name: "Sipulikasvit", info: "MYRKYLLISTÄ" },
    { name: "Sitrushedelmät", info: "Liian hapanta mahalle" },
    { name: "Avokado", info: "ERITTÄIN MYRKYLLISTÄ" },
    { name: "Jäävuorisalaatti", info: "Vain vettä, ei ravintoa" },
    { name: "Raparperi", info: "MYRKYLLISTÄ" }
  ]
}

type FoodCategory = keyof typeof FOOD_DATA

const CATEGORY_META: Record<
  FoodCategory,
  { title: string; emoji: string; cardClass: string; badgeClass: string }
> = {
  safe: {
    title: "Turvalliset",
    emoji: "✅",
    cardClass: "border-emerald-200 bg-emerald-50/60",
    badgeClass: "bg-emerald-100 text-emerald-800"
  },
  treats: {
    title: "Herkut",
    emoji: "🍓",
    cardClass: "border-amber-200 bg-amber-50/60",
    badgeClass: "bg-amber-100 text-amber-800"
  },
  danger: {
    title: "Vältä",
    emoji: "⛔",
    cardClass: "border-rose-200 bg-rose-50/60",
    badgeClass: "bg-rose-100 text-rose-800"
  }
}

const categoryOrder: FoodCategory[] = ["safe", "treats", "danger"]

const FoodGuide = ({ userId }: Props) => {
  const [guideText, setGuideText] = useState("")
  const [draftText, setDraftText] = useState("")
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let isMounted = true

    const loadGuide = async () => {
      setIsLoading(true)
      setError(null)

      const { data, error: fetchError } = await supabase
        .from("food_guide")
        .select("user_id, content, updated_at")
        .eq("user_id", userId)
        .maybeSingle<FoodGuideRecord>()

      if (!isMounted) return

      if (fetchError) {
        setError(fetchError.message || "Ruokaoppaan haku epäonnistui.")
        setGuideText(DEFAULT_GUIDE)
        setDraftText(DEFAULT_GUIDE)
        setUpdatedAt(null)
        setIsLoading(false)
        return
      }

      const content = data?.content?.trim() ? data.content : DEFAULT_GUIDE
      setGuideText(content)
      setDraftText(content)
      setUpdatedAt(data?.updated_at || null)
      setIsLoading(false)
    }

    void loadGuide()

    return () => {
      isMounted = false
    }
  }, [userId])

  const handleSave = async () => {
    setIsSaving(true)
    setError(null)

    const payloadText = draftText.trim() ? draftText : DEFAULT_GUIDE
    const now = new Date().toISOString()

    const { error: saveError } = await supabase.from("food_guide").upsert(
      {
        user_id: userId,
        content: payloadText,
        updated_at: now
      },
      { onConflict: "user_id" }
    )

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

  const updatedLabel = updatedAt
    ? new Date(updatedAt).toLocaleString("fi-FI", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      })
    : null

  return (
    <div className="rounded-[2rem] border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-black uppercase tracking-[0.15em] text-stone-700">Ruokaopas</h3>
          <p className="mt-1 text-xs text-stone-500">
            Muokkaa ruokintaohjetta suoraan sovelluksessa.
          </p>
        </div>
        {!isEditing ? (
          <button
            type="button"
            onClick={() => {
              setDraftText(guideText || DEFAULT_GUIDE)
              setIsEditing(true)
            }}
            className="rounded-xl bg-stone-100 px-3 py-2 text-[11px] font-black uppercase tracking-wider text-stone-700 transition hover:bg-stone-200"
          >
            Muokkaa
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraftText(guideText || DEFAULT_GUIDE)
              setIsEditing(false)
              setError(null)
            }}
            className="rounded-xl bg-stone-100 px-3 py-2 text-[11px] font-black uppercase tracking-wider text-stone-700 transition hover:bg-stone-200"
          >
            Peruuta
          </button>
        )}
      </div>

      {isLoading ? (
        <p className="rounded-2xl bg-stone-50 px-4 py-6 text-sm text-stone-500">Haetaan ruokaopasta...</p>
      ) : isEditing ? (
        <div className="space-y-3">
          <textarea
            value={draftText}
            onChange={(event) => setDraftText(event.target.value)}
            className="h-56 w-full resize-y rounded-2xl border border-stone-200 bg-stone-50 p-4 text-sm text-stone-700 outline-none ring-orange-200 transition focus:ring-2"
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
        <div className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-stone-700">{guideText || DEFAULT_GUIDE}</pre>
        </div>
      )}

      {error && <p className="mt-3 text-xs font-semibold text-red-500">{error}</p>}
      {updatedLabel && !isEditing && (
        <p className="mt-3 text-[11px] font-medium text-stone-400">Viimeksi päivitetty: {updatedLabel}</p>
      )}

      <div className="mt-6">
        <p className="mb-3 text-xs text-stone-500">
          Nopea muistilista turvallisista ruoista, herkuista ja vältettävistä ruoka-aineista.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {categoryOrder.map((category) => {
            const meta = CATEGORY_META[category]
            const foods = FOOD_DATA[category]

            return (
              <article key={category} className={`rounded-2xl border p-4 ${meta.cardClass}`}>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em] ${meta.badgeClass}`}
                >
                  <span className="mr-1">{meta.emoji}</span>
                  {meta.title}
                </span>

                <ul className="mt-3 space-y-2">
                  {foods.map((item) => (
                    <li key={item.name}>
                      <p className="text-sm font-semibold text-stone-800">{item.name}</p>
                      <p className="text-xs text-stone-600">{item.info}</p>
                    </li>
                  ))}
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
