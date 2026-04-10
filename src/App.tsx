import { useEffect, useRef, useState } from "react"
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

const isMissingArchivedRestoreFunctionError = (error: PostgrestLikeError | null | undefined) => {
  if (!error) return false
  if (error.code === "42883" || error.code === "PGRST202") return true

  const normalized = `${error.message || ""} ${error.details || ""} ${error.hint || ""}`.toLowerCase()
  return (
    normalized.includes("restore_archived_entries_for_authenticated_user") &&
    (normalized.includes("function") || normalized.includes("schema cache"))
  )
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
  const hasAttemptedArchivedRestoreRef = useRef(false)
  const [reportPreviewWindow, setReportPreviewWindow] = useState<Window | null>(null)
  const [reportPreviewContainer, setReportPreviewContainer] = useState<HTMLElement | null>(null)
  const [activeView, setActiveView] = useState<"diary" | "food-guide">("diary")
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
    hasAttemptedArchivedRestoreRef.current = false
  }, [session?.user?.id])

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
    document.documentElement.style.colorScheme = theme
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  }, [theme])

  async function fetchEntries(userId: string) {
    try {
      const { data, error } = await supabase
        .from('entries')
        .select('*')
        .eq('user_id', userId)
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
      const fetchedEntries = data || []
      if (fetchedEntries.length === 0) {
        const restored = await tryRestoreArchivedEntriesForCurrentUser()
        if (restored) {
          const { data: restoredData, error: restoredError } = await supabase
            .from('entries')
            .select('*')
            .eq('user_id', userId)
            .order('date', { ascending: false })
          if (restoredError) throw restoredError
          setEntries(restoredData || [])
          return
        }
      }

      setEntries(fetchedEntries)
    } catch (err: any) {
      console.error("Virhe tietoja haettaessa:", err.message)
    }
  }

  async function tryRestoreArchivedEntriesForCurrentUser() {
    if (hasAttemptedArchivedRestoreRef.current) return false
    hasAttemptedArchivedRestoreRef.current = true

    const { data, error } = await supabase.rpc('restore_archived_entries_for_authenticated_user')
    if (error) {
      if (isMissingArchivedRestoreFunctionError(error)) {
        return false
      }

      console.warn("Arkistoitujen merkintojen palautusyritys epäonnistui:", error.message)
      return false
    }

    const restoredCount = Number(data ?? 0)
    if (Number.isNaN(restoredCount) || restoredCount <= 0) return false
    console.info(`Palautettiin ${restoredCount} arkistoitua merkintaa entries-tauluun.`)
    return true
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
          if (legacyData) setEntries((prev) => [legacyData[0], ...prev])
          return
        }

        if (data) setEntries((prev) => [data[0], ...prev])
        return
      }

      const { data, error } = await supabase
        .from('entries')
        .insert([entry])
        .select()
      if (error) throw error
      if (data) setEntries((prev) => [data[0], ...prev])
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
      if (supportsUserScopedEntries) {
        const { data, error } = await supabase
          .from('entries')
          .update(payload)
          .eq('id', id)
          .eq('user_id', userId)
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
          return
        }

        setEntries((prev) => prev.map((e) => (e.id === id ? data : e)))
        setEditingId(null)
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
      if (supportsUserScopedEntries) {
        const { error } = await supabase
          .from('entries')
          .delete()
          .eq('id', id)
          .eq('user_id', userId)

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

            {/* LOMAKE - Piilotetaan kun muokkaus on päällä */}
            <section className="no-print pt-4">
              {!editingId ? (
                <div className="bg-white rounded-[2.5rem] p-8 shadow-2xl shadow-stone-200/50 border border-white dark:border-stone-700 dark:bg-stone-900 dark:shadow-stone-950/40">
                  <h2 className="text-xl font-black text-stone-800 mb-6 text-center italic tracking-tight dark:text-stone-100">Mitä Aamokselle kuuluu?</h2>
                  <EntryForm onAdd={addEntry} />
                </div>
              ) : (
                <div className="bg-orange-50/50 rounded-[2.5rem] p-8 border-2 border-dashed border-orange-200 text-center dark:border-orange-400/40 dark:bg-orange-900/20">
                  <p className="text-orange-700/60 text-sm font-medium italic dark:text-orange-200/80">
                    Muokkaus on auki ylempänä listassa...
                  </p>
                </div>
              )}
            </section>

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
        <div className="mx-auto grid max-w-[760px] grid-cols-2 gap-2">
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