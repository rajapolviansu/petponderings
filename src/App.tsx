import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { DiaryEntry } from "./types"
import EntryForm from "./components/EntryForm"
import EntryList from "./components/EntryList"
import Stats from "./components/Stats"
import Login from "./components/Login"
import PrintableReport from "./components/PrintableReport"
import FoodGuide from "./components/FoodGuide"
import { supabase } from "./supabaseClient"
import "./styles.css"

type Theme = "light" | "dark"

const THEME_STORAGE_KEY = "aamos-theme"
const GLOBAL_ENTRY_ACCESS_USER_IDS = new Set([
  "80dd8c3b-af93-4c7a-bd09-9b58112a25a3",
  "9a7e03b6-ed9c-4157-9068-47286763f796",
])

const getInitialTheme = (): Theme => {
  if (typeof window === "undefined") return "light"

  const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY)
  if (savedTheme === "light" || savedTheme === "dark") {
    return savedTheme
  }

  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

const toDateInputValue = (date: Date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

type PostgrestLikeError = {
  code?: string
  message?: string
  details?: string
  hint?: string
}

const isMissingUserIdColumnError = (error: PostgrestLikeError | null | undefined) => {
  if (!error) return false
  if (error.code === "42703" || error.code === "PGRST204") return true

  const normalized = `${error.message || ""} ${error.details || ""} ${error.hint || ""}`.toLowerCase()
  return normalized.includes("user_id") && (normalized.includes("column") || normalized.includes("schema cache"))
}

const hasGlobalEntryAccess = (userId: string | null | undefined) => {
  if (!userId) return false
  return GLOBAL_ENTRY_ACCESS_USER_IDS.has(userId)
}

function App() {
  const [session, setSession] = useState<any>(null)
  const [theme, setTheme] = useState<Theme>(() => getInitialTheme())
  const [entries, setEntries] = useState<DiaryEntry[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [filter, setFilter] = useState<
    'all' | 'poop' | 'shed' | 'calcium' | 'vitamin' | 'calciumD3' | 'brumating' | 'water'
  >('all')
  const [showAll, setShowAll] = useState(false)
  const [supportsUserScopedEntries, setSupportsUserScopedEntries] = useState(true)
  const [reportPreviewWindow, setReportPreviewWindow] = useState<Window | null>(null)
  const [reportPreviewContainer, setReportPreviewContainer] = useState<HTMLElement | null>(null)
  const [activeView, setActiveView] = useState<"diary" | "food-guide">("diary")
  const [isEntryFormOpen, setIsEntryFormOpen] = useState(false)
  const [reportFrom, setReportFrom] = useState<string>(() => {
    const now = new Date()
    const originalDay = now.getDate()
    const oneMonthEarlier = new Date(now)
    oneMonthEarlier.setDate(1)
    oneMonthEarlier.setMonth(oneMonthEarlier.getMonth() - 1)
    const lastDayOfTargetMonth = new Date(
      oneMonthEarlier.getFullYear(),
      oneMonthEarlier.getMonth() + 1,
      0
    ).getDate()
    oneMonthEarlier.setDate(Math.min(originalDay, lastDayOfTargetMonth))
    return toDateInputValue(oneMonthEarlier)
  })
  const [reportTo, setReportTo] = useState<string>(() => toDateInputValue(new Date()))

  // Autentikaation hallinta
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })
    return () => subscription.unsubscribe()
  }, [])

  // Haetaan tiedot kun sessio on aktiivinen
  useEffect(() => {
    const userId = session?.user?.id
    if (userId) {
      void fetchEntries(userId)
    }
  }, [session])

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
    document.documentElement.style.colorScheme = theme
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  }, [theme])

  async function fetchEntries(userId: string) {
    try {
      const baseQuery = supabase
        .from('entries')
        .select('*')
      const scopedQuery = hasGlobalEntryAccess(userId) ? baseQuery : baseQuery.eq('user_id', userId)

      const { data, error } = await scopedQuery
        .order('date', { ascending: false })
      if (error) {
        if (!isMissingUserIdColumnError(error)) throw error

        console.warn("entries.user_id puuttuu, käytetään legacy-hakua ilman user_id-suodatinta.")
        const { data: legacyData, error: legacyError } = await supabase
          .from('entries')
          .select('*')
          .order('date', { ascending: false })
        if (legacyError) throw legacyError
        setSupportsUserScopedEntries(false)
        setEntries(legacyData || [])
        return
      }

      setSupportsUserScopedEntries(true)
      setEntries(data || [])
    } catch (err: any) {
      console.error("Virhe tietoja haettaessa:", err.message)
    }
  }

  const returnToDiaryHome = (scrollToTop = false) => {
    setIsEntryFormOpen(false)
    setActiveView("diary")
    setShowAll(false)

    if (scrollToTop) {
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: "smooth" })
      })
    }
  }

  const addEntry = async (entry: DiaryEntry) => {
    const userId = session?.user?.id
    if (!userId) {
      alert("Sessio vanhentui. Kirjaudu uudelleen.")
      return
    }

    try {
      if (supportsUserScopedEntries) {
        const { data, error } = await supabase
          .from('entries')
          .insert([{ ...entry, user_id: userId }])
          .select()

        if (error) {
          if (!isMissingUserIdColumnError(error)) throw error

          console.warn("entries.user_id puuttuu, tallennetaan legacy-muodossa ilman user_id-kenttää.")
          const { data: legacyData, error: legacyError } = await supabase
            .from('entries')
            .insert([entry])
            .select()
          if (legacyError) throw legacyError
          setSupportsUserScopedEntries(false)
          if (legacyData) {
            setEntries((prev) => [legacyData[0], ...prev])
            returnToDiaryHome()
          }
          return
        }

        if (data) {
          setEntries((prev) => [data[0], ...prev])
          returnToDiaryHome()
        }
        return
      }

      const { data, error } = await supabase
        .from('entries')
        .insert([entry])
        .select()
      if (error) throw error
      if (data) {
        setEntries((prev) => [data[0], ...prev])
        returnToDiaryHome()
      }
    } catch (err: any) { alert("Tallennus epäonnistui: " + err.message) }
  }
  
  const updateEntry = async (updated: DiaryEntry) => {
    const userId = session?.user?.id
    if (!userId) {
      alert("Sessio vanhentui. Kirjaudu uudelleen.")
      return
    }

    try {
      const { id, user_id: _ignoredUserId, ...payload } = updated
      const canAccessAllEntries = hasGlobalEntryAccess(userId)
      if (supportsUserScopedEntries) {
        let updateQuery = supabase
          .from('entries')
          .update(payload)
          .eq('id', id)
        if (!canAccessAllEntries) {
          updateQuery = updateQuery.eq('user_id', userId)
        }

        const { data, error } = await updateQuery
          .select()
          .single()

        if (error) {
          if (!isMissingUserIdColumnError(error)) throw error

          console.warn("entries.user_id puuttuu, paivitetaan legacy-muodossa ilman user_id-ehtoa.")
          const { data: legacyData, error: legacyError } = await supabase
            .from('entries')
            .update(payload)
            .eq('id', id)
            .select()
            .single()
          if (legacyError) throw legacyError
          setSupportsUserScopedEntries(false)
          setEntries((prev) => prev.map((e) => (e.id === id ? legacyData : e)))
          setEditingId(null)
          returnToDiaryHome(true)
          return
        }

        setEntries((prev) => prev.map((e) => (e.id === id ? data : e)))
        setEditingId(null)
        returnToDiaryHome(true)
        return
      }

      const { data, error } = await supabase
        .from('entries')
        .update(payload)
        .eq('id', id)
        .select()
        .single()
      if (error) throw error
      setEntries((prev) => prev.map((e) => (e.id === id ? data : e)))
      setEditingId(null)
      returnToDiaryHome(true)
    } catch (err: any) { alert("Päivitys epäonnistui: " + err.message) }
  }

  const deleteEntry = async (id: string) => {
    const userId = session?.user?.id
    if (!userId) {
      alert("Sessio vanhentui. Kirjaudu uudelleen.")
      return
    }

    if (!window.confirm("Poistetaanko merkintä pysyvästi?")) return
    try {
      const canAccessAllEntries = hasGlobalEntryAccess(userId)
      if (supportsUserScopedEntries) {
        let deleteQuery = supabase
          .from('entries')
          .delete()
          .eq('id', id)
        if (!canAccessAllEntries) {
          deleteQuery = deleteQuery.eq('user_id', userId)
        }

        const { error } = await deleteQuery

        if (error) {
          if (!isMissingUserIdColumnError(error)) throw error

          console.warn("entries.user_id puuttuu, poistetaan legacy-muodossa ilman user_id-ehtoa.")
          const { error: legacyError } = await supabase
            .from('entries')
            .delete()
            .eq('id', id)
          if (legacyError) throw legacyError
          setSupportsUserScopedEntries(false)
          setEntries((prev) => prev.filter((entry) => entry.id !== id))
          return
        }

        setEntries((prev) => prev.filter((entry) => entry.id !== id))
        return
      }

      const { error } = await supabase
        .from('entries')
        .delete()
        .eq('id', id)
      if (error) throw error
      setEntries((prev) => prev.filter((entry) => entry.id !== id))
    } catch (err: any) { alert("Poisto epäonnistui: " + err.message) }
  }

  // Suodatuslogiikka
  const filteredEntries = entries.filter(entry => {
    if (filter === 'poop') return entry.hasPooped
    if (filter === 'shed') return entry.isShedding
    if (filter === 'calcium') return entry.calciumGiven
    if (filter === 'vitamin') return entry.vitaminGiven
    if (filter === 'calciumD3') return entry.calciumD3Given
    if (filter === 'brumating') return entry.is_brumating
    if (filter === 'water') return Number(entry.water) > 0
    return true
  })

  // Näytetään joko 1 tai kaikki
  const displayedEntries = showAll ? filteredEntries : filteredEntries.slice(0, 3)
  const reportEntries = [...entries]
    .filter((entry) => {
      if (reportFrom && entry.date < reportFrom) return false
      if (reportTo && entry.date > reportTo) return false
      return true
    })
    .sort((a, b) => a.date.localeCompare(b.date))

  const resetReportPreviewState = () => {
    setReportPreviewWindow(null)
    setReportPreviewContainer(null)
  }

  const ensureReportPreviewWindow = () => {
    if (reportPreviewWindow && !reportPreviewWindow.closed && reportPreviewContainer) {
      reportPreviewWindow.focus()
      return reportPreviewWindow
    }

    const popupWindow = window.open(
      "",
      "aamos-report-preview",
      "width=980,height=880,resizable=yes,scrollbars=yes"
    )

    if (!popupWindow) {
      alert("Esikatseluikkunaa ei voitu avata. Tarkista selaimen ponnahdusikkuna-asetus.")
      return null
    }

    popupWindow.document.documentElement.lang = "fi"
    popupWindow.document.title = "Elainlaakariraportti"
    popupWindow.document.head.innerHTML = ""
    popupWindow.document.body.innerHTML = ""
    popupWindow.document.body.className = "bg-[#FDF8F3] text-stone-800 dark:bg-stone-950 dark:text-stone-100"
    popupWindow.document.documentElement.classList.toggle("dark", theme === "dark")
    popupWindow.document.documentElement.style.colorScheme = theme

    document.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
      popupWindow.document.head.appendChild(node.cloneNode(true))
    })

    const previewRoot = popupWindow.document.createElement("div")
    previewRoot.id = "report-preview-root"
    previewRoot.className = "mx-auto max-w-[1120px] px-3 pb-8 pt-6 sm:px-6"
    popupWindow.document.body.appendChild(previewRoot)

    popupWindow.addEventListener("beforeunload", resetReportPreviewState)

    setReportPreviewWindow(popupWindow)
    setReportPreviewContainer(previewRoot)
    popupWindow.focus()

    return popupWindow
  }

  const openReportPreview = (printAfterOpen = false) => {
    const wasAlreadyOpen = Boolean(reportPreviewWindow && !reportPreviewWindow.closed)
    const popupWindow = ensureReportPreviewWindow()
    if (!popupWindow) return

    popupWindow.focus()

    if (printAfterOpen) {
      const printDelay = wasAlreadyOpen ? 120 : 500
      window.setTimeout(() => popupWindow.print(), printDelay)
    }
  }

  const printReport = () => {
    window.print()
  }

  const toggleTheme = () => {
    setTheme((previous) => (previous === "dark" ? "light" : "dark"))
  }

  useEffect(() => {
    if (!reportPreviewWindow || reportPreviewWindow.closed) return

    reportPreviewWindow.document.documentElement.classList.toggle("dark", theme === "dark")
    reportPreviewWindow.document.documentElement.style.colorScheme = theme
  }, [reportPreviewWindow, theme])

  useEffect(() => {
    return () => {
      if (reportPreviewWindow && !reportPreviewWindow.closed) {
        reportPreviewWindow.close()
      }
    }
  }, [reportPreviewWindow])

  useEffect(() => {
    if (editingId) {
      setIsEntryFormOpen(false)
    }
  }, [editingId])

  if (!session) return <Login theme={theme} onToggleTheme={toggleTheme} />

  return (
    <div className="min-h-screen bg-[#FDF8F3] text-stone-800 font-sans transition-colors selection:bg-orange-200 dark:bg-stone-950 dark:text-stone-100 dark:selection:bg-orange-500/40">
      <div className="mx-auto max-w-[1120px] px-3 pb-24 pt-0 sm:p-6 sm:pb-24">
        
        {/* HEADER */}
        <header className="no-print mb-10 pt-8 flex flex-col items-center relative text-center">
          <button
            type="button"
            onClick={toggleTheme}
            className="absolute left-0 top-0 text-[10px] bg-white/60 backdrop-blur-md text-stone-500 px-4 py-2 rounded-2xl font-bold border border-stone-100 shadow-sm active:scale-95 transition-all dark:bg-stone-800/80 dark:border-stone-700 dark:text-stone-200"
            aria-label={theme === "dark" ? "Vaihda vaaleaan teemaan" : "Vaihda tummaan teemaan"}
          >
            {theme === "dark" ? "☀️ VAALEA" : "🌙 TUMMA"}
          </button>
          <button 
            onClick={() => supabase.auth.signOut()} 
            className="absolute right-0 top-0 text-[10px] bg-white/50 backdrop-blur-md text-stone-400 px-4 py-2 rounded-2xl font-bold border border-stone-100 shadow-sm active:scale-95 transition-all dark:bg-stone-800/80 dark:border-stone-700 dark:text-stone-200"
          >
            LOGOUT
          </button>
          
          <div className="w-16 h-16 bg-gradient-to-br from-orange-400 to-orange-600 rounded-[2rem] shadow-xl shadow-orange-200 flex items-center justify-center text-3xl mb-4">
            🦎
          </div>
          <h1 className="text-3xl font-black text-stone-900 tracking-tight leading-none dark:text-white">Aamos</h1>
          <p className="text-stone-400 text-[10px] uppercase tracking-[0.2em] font-bold mt-3 dark:text-stone-300">
            {session.user.email}
          </p>
        </header>

        <main className="grid gap-8">
          <div className={`space-y-8 ${activeView === "diary" ? "block" : "hidden"} lg:block`}>
            {/* STATS-KORTIT */}
            <section className="no-print animate-in fade-in slide-in-from-bottom-4 duration-700">
              <Stats entries={entries} />
            </section>

            {/* FILTTERIT */}
            <section className="no-print">
              <div className="rounded-[1.75rem] border border-stone-200/80 bg-white p-2 shadow-sm dark:border-stone-700 dark:bg-stone-900">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { id: 'all', label: 'Kaikki', icon: '✨' },
                    { id: 'poop', label: 'Uloste', icon: '💩' },
                    { id: 'shed', label: 'Takin vaihto', icon: '🦎' },
                    { id: 'calcium', label: 'Kalsium', icon: '🦴' },
                    { id: 'vitamin', label: 'Vitamiini', icon: '💊' },
                    { id: 'calciumD3', label: 'Kalsium D3', icon: '☀️' },
                    { id: 'brumating', label: 'Lepo', icon: '❄️' },
                    { id: 'water', label: 'Vesi', icon: '💧' }
                  ].map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setFilter(f.id as any)}
                      className={`flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-[10px] sm:text-[11px] font-black tracking-wide transition-all ${
                        filter === f.id
                          ? 'bg-stone-800 text-white shadow-md shadow-stone-200 dark:bg-orange-600 dark:shadow-orange-900/30'
                          : 'bg-stone-50 text-stone-500 hover:bg-stone-100 hover:text-stone-700 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700 dark:hover:text-white'
                      }`}
                    >
                      <span>{f.icon}</span>
                      <span className="leading-tight text-center">{f.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* MERKINNÄT LISTA */}
            <section className="no-print space-y-4">
              <div className="flex justify-between items-end px-2">
                <h3 className="text-[10px] font-black text-stone-400 uppercase tracking-[0.15em] dark:text-stone-400">
                  {showAll ? "Kaikki merkinnät" : "Uusin merkintä"}
                </h3>
                {filteredEntries.length > 1 && (
                  <button
                    onClick={() => setShowAll(!showAll)}
                    className="text-xs font-bold text-orange-600 hover:text-orange-700 transition-colors dark:text-orange-400 dark:hover:text-orange-300"
                  >
                    {showAll ? "Näytä uusin" : `Arkisto (${filteredEntries.length})`}
                  </button>
                )}
              </div>

              <div className="transition-all duration-500">
                <EntryList
                  entries={displayedEntries}
                  editingId={editingId}
                  onEdit={setEditingId}
                  onDelete={deleteEntry}
                  onUpdate={updateEntry}
                />
              </div>
            </section>

            <hr className="no-print border-stone-200/50 my-10 dark:border-stone-700/70" />

            {/* TULOSTUS / RAPORTTI */}
            <section className="no-print rounded-[2rem] border border-stone-200 bg-white p-5 shadow-sm sm:p-6 dark:border-stone-700 dark:bg-stone-900">
              <div className="flex flex-col gap-4">
                <div>
                  <h3 className="text-sm font-black uppercase tracking-[0.15em] text-stone-600 dark:text-stone-300">Tulostettava raportti</h3>
                  <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                    Valitse aikaväli, esikatsele raportti ja tulosta tai tallenna PDF eläinlääkärikäyntiä varten.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                    Alkaen
                    <input
                      type="date"
                      value={reportFrom}
                      onChange={(event) => setReportFrom(event.target.value)}
                      className="mt-1 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-700 outline-none ring-orange-200 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
                    />
                  </label>
                  <label className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                    Asti
                    <input
                      type="date"
                      value={reportTo}
                      onChange={(event) => setReportTo(event.target.value)}
                      className="mt-1 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-700 outline-none ring-orange-200 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => openReportPreview(false)}
                    className="rounded-xl bg-stone-100 px-4 py-2 text-xs font-black uppercase tracking-wider text-stone-700 transition hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-100 dark:hover:bg-stone-700"
                  >
                    Avaa esikatselu
                  </button>
                  <button
                    onClick={printReport}
                    className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-orange-300"
                    disabled={reportEntries.length === 0}
                  >
                    Tulosta / tallenna PDF
                  </button>
                </div>
              </div>
            </section>

            <section className="no-print hidden lg:block">
              <FoodGuide userId={session.user.id} />
            </section>
          </div>

          <section className={`no-print ${activeView === "food-guide" ? "block" : "hidden"} lg:hidden`}>
            <FoodGuide userId={session.user.id} />
          </section>
        </main>
      </div>
      <section className="hidden print-area mx-auto max-w-[1120px] px-3 pb-8 pt-6 sm:px-6">
        <PrintableReport
          entries={reportEntries}
          dateFrom={reportFrom}
          dateTo={reportTo}
          petName="Aamos Loki"
          ownerEmail={session.user.email}
        />
      </section>
      <nav className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-stone-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden dark:border-stone-700 dark:bg-stone-900/95">
        <div className="mx-auto grid max-w-[760px] grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setActiveView("diary")}
            className={`rounded-2xl px-4 py-3 text-[11px] font-black uppercase tracking-wider transition ${
              activeView === "diary"
                ? "bg-stone-800 text-white shadow-md shadow-stone-300 dark:bg-orange-600 dark:shadow-orange-900/30"
                : "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300"
            }`}
          >
            Paivakirja
          </button>
          <button
            type="button"
            onClick={() => setIsEntryFormOpen(true)}
            disabled={Boolean(editingId)}
            className="rounded-2xl bg-orange-600 px-4 py-3 text-[11px] font-black uppercase tracking-wider text-white shadow-md shadow-orange-200 transition hover:bg-orange-700 active:scale-95 disabled:cursor-not-allowed disabled:bg-stone-400 disabled:shadow-none"
          >
            {editingId ? "Muokkaus käynnissä" : "Tee merkintä"}
          </button>
          <button
            type="button"
            onClick={() => setActiveView("food-guide")}
            className={`rounded-2xl px-4 py-3 text-[11px] font-black uppercase tracking-wider transition ${
              activeView === "food-guide"
                ? "bg-orange-600 text-white shadow-md shadow-orange-200"
                : "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300"
            }`}
          >
            Ruokaopas
          </button>
        </div>
      </nav>
      {isEntryFormOpen && !editingId && (
        <div
          className="no-print fixed inset-0 z-40 flex items-end justify-center bg-stone-950/55 p-2 sm:p-4"
          onClick={() => setIsEntryFormOpen(false)}
        >
          <section
            className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-[2.5rem] border border-white bg-white p-5 shadow-2xl shadow-stone-900/35 sm:p-8 dark:border-stone-700 dark:bg-stone-900"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between gap-3">
              <h2 className="text-xl font-black italic tracking-tight text-stone-800 dark:text-stone-100">
                Mitä Aamokselle kuuluu?
              </h2>
              <button
                type="button"
                onClick={() => setIsEntryFormOpen(false)}
                className="rounded-full bg-stone-100 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-stone-600 transition hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
              >
                Sulje
              </button>
            </div>
            <EntryForm onAdd={addEntry} />
          </section>
        </div>
      )}
      {reportPreviewContainer &&
        createPortal(
          <section className="preview-area">
            <PrintableReport
              entries={reportEntries}
              dateFrom={reportFrom}
              dateTo={reportTo}
              petName="Aamos Loki"
              ownerEmail={session.user.email}
            />
          </section>,
          reportPreviewContainer
        )}
    </div>
  )
}

export default App