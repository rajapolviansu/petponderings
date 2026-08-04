import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { DiaryEntry, Pet, SPECIES_OPTIONS, PetSpecies, SPECIES_CARE_CATEGORIES } from "./types"
import EntryForm from "./components/EntryForm"
import EntryList from "./components/EntryList"
import Stats from "./components/Stats"
import Login from "./components/Login"
import PrintableReport from "./components/PrintableReport"
import FoodGuide from "./components/FoodGuide"
import PetManager from "./components/PetManager"
import OfflineBanner from "./components/OfflineBanner"
import { getAuthRedirectUrl, supabase } from "./supabaseClient"
import { authApi } from "./apiClient"
import { useOnlineStatus } from "./hooks/useOnlineStatus"
import { cacheEntries, cachePets, readCachedEntries, readCachedPets } from "./offline/cache"
import { countQueuedMutations, enqueueMutation, outboxEvents } from "./offline/outbox"
import { flushOutbox } from "./offline/syncOutbox"
import "./styles.css"

type Theme = "light" | "dark"

const THEME_STORAGE_KEY = "pp-theme"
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

const uniqueEmails = (emails: string[], currentUserEmail?: string | null) => {
  const ownEmail = currentUserEmail?.trim().toLowerCase()
  return Array.from(new Set(emails.map((email) => email.trim().toLowerCase()).filter(Boolean))).filter(
    (email) => email !== ownEmail
  )
}

type AuthUser = { id: string; email: string }
type Session = { user: AuthUser } | null

const getInitialResetToken = (): string | null => {
  if (typeof window === "undefined") return null
  return new URLSearchParams(window.location.search).get("reset_token")
}

function App() {
  const isOnline = useOnlineStatus()
  const [pendingSyncCount, setPendingSyncCount] = useState(0)
  const [session, setSession] = useState<Session>(null)
  const [resetToken, setResetToken] = useState<string | null>(() => getInitialResetToken())
  const [theme, setTheme] = useState<Theme>(() => getInitialTheme())
  const [pets, setPets] = useState<Pet[]>([])
  const [activePetId, setActivePetId] = useState<string | null>(null)
  const [entries, setEntries] = useState<DiaryEntry[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [filter, setFilter] = useState<
    'all' | 'poop' | 'shed' | 'calcium' | 'vitamin' | 'calciumD3' | 'brumating' | 'water' | 'medication' | `care:${string}`
  >('all')
  const [showAll, setShowAll] = useState(false)
  const [isPetsLoading, setIsPetsLoading] = useState(false)
  const [isCreatingPet, setIsCreatingPet] = useState(false)
  const [petError, setPetError] = useState<string | null>(null)
  const [petNotice, setPetNotice] = useState<string | null>(null)
  const [reportPreviewWindow, setReportPreviewWindow] = useState<Window | null>(null)
  const [reportPreviewContainer, setReportPreviewContainer] = useState<HTMLElement | null>(null)
  const [activeView, setActiveView] = useState<"diary" | "food-guide">("diary")
  const [isEntryFormOpen, setIsEntryFormOpen] = useState(false)
  const [isPetManagerOpen, setIsPetManagerOpen] = useState(false)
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

  // Autentikaation hallinta: istunto luetaan httpOnly-evästeestä backendin kautta.
  useEffect(() => {
    let cancelled = false
    authApi
      .getSession()
      .then(({ user }) => {
        if (!cancelled) setSession(user ? { user } : null)
      })
      .catch(() => {
        if (!cancelled) setSession(null)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const clearResetToken = () => {
    setResetToken(null)
    const url = new URL(window.location.href)
    url.searchParams.delete("reset_token")
    window.history.replaceState({}, "", url.toString())
  }

  const handleLogout = async () => {
    try {
      await authApi.logout()
    } finally {
      setSession(null)
    }
  }

  const refreshPendingSyncCount = async (userId: string) => {
    const count = await countQueuedMutations(userId)
    setPendingSyncCount(count)
  }

  // Pending-sync-laskuri on aina käyttäjäkohtainen — kirjautumaton/vaihtunut käyttäjä ei näe
  // toisen tilin jonossa olevaa määrää.
  useEffect(() => {
    const userId = session?.user?.id
    if (!userId) {
      setPendingSyncCount(0)
      return
    }

    void refreshPendingSyncCount(userId)
    const handleOutboxChange = () => void refreshPendingSyncCount(userId)
    outboxEvents.addEventListener("change", handleOutboxChange)
    return () => outboxEvents.removeEventListener("change", handleOutboxChange)
  }, [session?.user?.id])

  // Kun yhteys palautuu TAI kun auth-sessio valmistuu (kumpi tahansa voi tapahtua ensin
  // käynnistyksessä), tyhjennetään jonossa olevat muutokset ja haetaan tuoreet tiedot
  // mahdollisten offline-aikaisten muutosten päälle. flushOutbox on aina rajattu nykyiseen
  // käyttäjään, joten toisen tilin jonossa olevia kirjoituksia ei koskaan replayata tässä.
  useEffect(() => {
    const userId = session?.user?.id
    if (!isOnline || !userId) return

    let cancelled = false
    const sync = async () => {
      const { remaining } = await flushOutbox(userId)
      if (cancelled) return
      setPendingSyncCount(remaining)

      await loadPets(activePetId ?? undefined)
      if (activePetId) {
        await fetchEntries(activePetId)
      }
    }
    void sync()

    return () => {
      cancelled = true
    }
  }, [isOnline, session?.user?.id])

  // Haetaan kayttajan lemmikit kun sessio on aktiivinen.
  useEffect(() => {
    const userId = session?.user?.id
    if (userId) {
      void loadPets()
      return
    }

    setPets([])
    setActivePetId(null)
    setEntries([])
  }, [session])

  useEffect(() => {
    setFilter('all')
    setShowAll(false)
  }, [activePetId])

  useEffect(() => {
    if (!session?.user?.id || !activePetId) {
      setEntries([])
      return
    }

    let cancelled = false
    const refreshEntries = () => fetchEntries(activePetId, () => !cancelled)
    void refreshEntries()

    const entriesChannel = supabase
      .channel(`entries:${activePetId}-${Math.random().toString(36).slice(2, 9)}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "entries", filter: `pet_id=eq.${activePetId}` },
        () => {
          void refreshEntries()
        }
      )
      .subscribe()

    return () => {
      cancelled = true
      void supabase.removeChannel(entriesChannel)
    }
  }, [session?.user?.id, activePetId])

  useEffect(() => {
    if (!session?.user?.id) return

    let cancelled = false
    const refreshPets = () => {
      if (cancelled) return
      void loadPets(activePetId ?? undefined)
    }

    const petsChannel = supabase
      .channel(`pets:${session.user.id}-${Math.random().toString(36).slice(2, 9)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "pets" }, refreshPets)
      .on("postgres_changes", { event: "*", schema: "public", table: "pet_members" }, refreshPets)
      .subscribe()

    return () => {
      cancelled = true
      void supabase.removeChannel(petsChannel)
    }
  }, [session?.user?.id, activePetId])

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
    document.documentElement.style.colorScheme = theme
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  }, [theme])

  const applyCachedPets = async (userId: string, preferredPetId?: string) => {
    const cachedPets = await readCachedPets(userId)
    setPets(cachedPets)
    setActivePetId((currentPetId) => {
      if (preferredPetId && cachedPets.some((pet) => pet.id === preferredPetId)) return preferredPetId
      if (currentPetId && cachedPets.some((pet) => pet.id === currentPetId)) return currentPetId
      return cachedPets[0]?.id ?? null
    })
  }

  async function loadPets(preferredPetId?: string) {
    const userId = session?.user?.id
    if (!userId) return

    setIsPetsLoading(true)
    setPetError(null)

    if (!isOnline) {
      await applyCachedPets(userId, preferredPetId)
      setIsPetsLoading(false)
      return
    }

    try {
      const { error: claimError } = await supabase.rpc("claim_pet_memberships_for_current_user")
      if (claimError) {
        console.warn("Lemmikkijäsenyyksien hyväksyntä epäonnistui:", claimError.message)
      }

      const { data, error } = await supabase
        .from("pets")
        .select("*")
        .order("created_at", { ascending: true })

      if (error) throw error

      const nextPets = (data || []) as Pet[]
      setPets(nextPets)
      await cachePets(userId, nextPets)
      setActivePetId((currentPetId) => {
        if (preferredPetId && nextPets.some((pet) => pet.id === preferredPetId)) return preferredPetId
        if (currentPetId && nextPets.some((pet) => pet.id === currentPetId)) return currentPetId
        return nextPets[0]?.id ?? null
      })
    } catch (err: any) {
      const cachedPets = await readCachedPets(userId)
      if (cachedPets.length > 0) {
        console.warn("Lemmikkien haku epäonnistui, näytetään välimuistista:", err.message)
        setPetError("Ei yhteyttä palvelimeen — näytetään viimeksi tallennetut tiedot.")
        await applyCachedPets(userId, preferredPetId)
      } else {
        console.error("Virhe lemmikkejä haettaessa:", err.message)
        setPetError(err.message || "Lemmikkien haku epäonnistui.")
        setPets([])
        setActivePetId(null)
        setEntries([])
      }
    } finally {
      setIsPetsLoading(false)
    }
  }

  async function fetchEntries(petId: string, shouldApplyResult: () => boolean = () => true) {
    const userId = session?.user?.id
    if (!userId) return

    if (!isOnline) {
      const cachedEntries = await readCachedEntries(userId, petId)
      if (shouldApplyResult()) setEntries(cachedEntries)
      return
    }

    try {
      const { data, error } = await supabase
        .from('entries')
        .select('*')
        .eq('pet_id', petId)
        .order('date', { ascending: false })

      if (error) throw error
      if (!shouldApplyResult()) return

      const nextEntries = data || []
      setEntries(nextEntries)
      await cacheEntries(userId, petId, nextEntries)
    } catch (err: any) {
      console.error("Virhe tietoja haettaessa, näytetään välimuistista:", err.message)
      const cachedEntries = await readCachedEntries(userId, petId)
      if (shouldApplyResult()) setEntries(cachedEntries)
    }
  }

  async function sendPetInviteEmails(invitedEmails: string[]) {
    if (invitedEmails.length === 0) return

    const results = await Promise.all(
      invitedEmails.map(async (email) => {
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: {
            emailRedirectTo: getAuthRedirectUrl(),
            shouldCreateUser: true
          }
        })

        return { email, error }
      })
    )

    const failedInvites = results.filter((result) => result.error)
    if (failedInvites.length > 0) {
      throw new Error(
        `Kutsusähköpostin lähetys epäonnistui: ${failedInvites
          .map((result) => result.email)
          .join(", ")}.`
      )
    }
  }

  const createPet = async (name: string, species: string, memberEmails: string[]) => {
    const userId = session?.user?.id
    if (!userId) {
      alert("Sessio vanhentui. Kirjaudu uudelleen.")
      return false
    }

    setIsCreatingPet(true)
    setPetError(null)
    setPetNotice(null)

    try {
      const petId = crypto.randomUUID()
      const acceptedAt = new Date().toISOString()
      const currentUserEmail = session.user.email?.trim().toLowerCase() || null
      const invitedEmails = uniqueEmails(memberEmails, currentUserEmail)

      const { error: createPetError } = await supabase.rpc("create_pet_with_memberships", {
        pet_id: petId,
        name,
        species,
        user_id: userId,
        owner_email: currentUserEmail,
        member_emails: invitedEmails,
        accepted_at: acceptedAt
      })
      if (createPetError) throw createPetError

      try {
        await sendPetInviteEmails(invitedEmails)
        if (invitedEmails.length > 0) {
          setPetNotice(`Kutsusähköposti lähetetty: ${invitedEmails.join(", ")}.`)
        }
      } catch (inviteErr: any) {
        console.error("Kutsusähköpostin lähetys epäonnistui:", inviteErr.message)
        setPetNotice(
          "Lemmikki luotiin, mutta kutsusähköpostia ei voitu lähettää. Kutsuttu omistaja näkee lemmikin kirjautumalla samalla sähköpostiosoitteella."
        )
      }

      await loadPets(petId)
      return true
    } catch (err: any) {
      console.error("Lemmikin luonti epäonnistui:", err.message)
      setPetError(err.message || "Lemmikin luonti epäonnistui.")
      return false
    } finally {
      setIsCreatingPet(false)
    }
  }

  const selectPet = (petId: string) => {
    setActivePetId(petId)
    setIsPetManagerOpen(false)
  }

  const createPetAndClose = async (name: string, species: PetSpecies, memberEmails: string[]) => {
    const wasCreated = await createPet(name, species, memberEmails)
    if (wasCreated) setIsPetManagerOpen(false)
    return wasCreated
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

  const queueEntryInsert = async (entry: DiaryEntry, userId: string, petId: string) => {
    const optimisticEntry = { ...entry, user_id: userId, pet_id: petId } as DiaryEntry
    const nextEntries = [optimisticEntry, ...entries]
    setEntries(nextEntries)
    await cacheEntries(userId, petId, nextEntries)
    await enqueueMutation({ kind: "entry-insert", userId, petId, entry })
    await refreshPendingSyncCount(userId)
    returnToDiaryHome()
  }

  const addEntry = async (entry: DiaryEntry) => {
    const userId = session?.user?.id
    if (!userId || !activePetId) {
      alert("Valitse lemmikki ennen merkinnän tallentamista.")
      return
    }

    if (!isOnline) {
      await queueEntryInsert(entry, userId, activePetId)
      return
    }

    try {
      const { data, error } = await supabase
        .from('entries')
        .insert([{ ...entry, user_id: userId, pet_id: activePetId }])
        .select()
      if (error) throw error
      if (data) {
        setEntries((prev) => [data[0], ...prev])
        returnToDiaryHome()
      }
    } catch (err: any) {
      if (!navigator.onLine) {
        await queueEntryInsert(entry, userId, activePetId)
        return
      }
      alert("Tallennus epäonnistui: " + err.message)
    }
  }

  const queueEntryUpdate = async (updated: DiaryEntry, userId: string, petId: string) => {
    const nextEntries = entries.map((e) => (e.id === updated.id ? updated : e))
    setEntries(nextEntries)
    await cacheEntries(userId, petId, nextEntries)
    await enqueueMutation({ kind: "entry-update", userId, petId, entry: updated })
    await refreshPendingSyncCount(userId)
    setEditingId(null)
    returnToDiaryHome(true)
  }

  const updateEntry = async (updated: DiaryEntry) => {
    const userId = session?.user?.id
    if (!userId || !activePetId) {
      alert("Valitse lemmikki ennen merkinnän päivittämistä.")
      return
    }

    if (!isOnline) {
      await queueEntryUpdate(updated, userId, activePetId)
      return
    }

    try {
      const {
        id,
        user_id: _ignoredUserId,
        pet_id: _ignoredPetId,
        created_at: _ignoredCreatedAt,
        ...payload
      } = updated
      void _ignoredUserId
      void _ignoredPetId
      void _ignoredCreatedAt

      const { data, error } = await supabase
        .from('entries')
        .update(payload)
        .eq('id', id)
        .eq('pet_id', activePetId)
        .select()
        .single()
      if (error) throw error
      setEntries((prev) => prev.map((e) => (e.id === id ? data : e)))
      setEditingId(null)
      returnToDiaryHome(true)
    } catch (err: any) {
      if (!navigator.onLine) {
        await queueEntryUpdate(updated, userId, activePetId)
        return
      }
      alert("Päivitys epäonnistui: " + err.message)
    }
  }

  const queueEntryDelete = async (id: string, userId: string, petId: string) => {
    const nextEntries = entries.filter((entry) => entry.id !== id)
    setEntries(nextEntries)
    await cacheEntries(userId, petId, nextEntries)
    await enqueueMutation({ kind: "entry-delete", userId, petId, entryId: id })
    await refreshPendingSyncCount(userId)
  }

  const deleteEntry = async (id: string) => {
    const userId = session?.user?.id
    if (!userId || !activePetId) {
      alert("Valitse lemmikki ennen merkinnän poistamista.")
      return
    }

    if (!window.confirm("Poistetaanko merkintä pysyvästi?")) return

    if (!isOnline) {
      await queueEntryDelete(id, userId, activePetId)
      return
    }

    try {
      const { error } = await supabase
        .from('entries')
        .delete()
        .eq('id', id)
        .eq('pet_id', activePetId)
      if (error) throw error
      setEntries((prev) => prev.filter((entry) => entry.id !== id))
    } catch (err: any) {
      if (!navigator.onLine) {
        await queueEntryDelete(id, userId, activePetId)
        return
      }
      alert("Poisto epäonnistui: " + err.message)
    }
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
    if (filter === 'medication') return entry.medicationGiven
    if (filter.startsWith('care:')) return Boolean(entry.care_flags?.[filter.slice('care:'.length)])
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
  const activePet = activePetId ? pets.find((pet) => pet.id === activePetId) ?? null : null
  const speciesCareFilterOptions = (SPECIES_CARE_CATEGORIES[activePet?.species as PetSpecies] ?? []).map(
    (category) => ({ id: `care:${category.key}` as const, label: category.label, icon: category.icon })
  )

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

  if (!session || resetToken) {
    return (
      <Login
        theme={theme}
        onToggleTheme={toggleTheme}
        resetToken={resetToken}
        onPasswordResetComplete={clearResetToken}
        onAuthenticated={(user) => setSession({ user })}
      />
    )
  }

  return (
    <div className="min-h-screen bg-[#FDF8F3] text-stone-800 font-sans transition-colors selection:bg-orange-200 dark:bg-stone-950 dark:text-stone-100 dark:selection:bg-orange-500/40">
      <div className="mx-auto max-w-[1120px] px-3 pb-24 pt-0 sm:p-6 sm:pb-24">
        <OfflineBanner isOnline={isOnline} pendingSyncCount={pendingSyncCount} />

        {/* HEADER */}
        <header className="no-print mb-10 pt-8 flex flex-col items-center text-center">
          <div className="mb-6 flex w-full items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPetManagerOpen(true)}
                className="text-[10px] bg-white/60 backdrop-blur-md text-stone-500 px-4 py-2 rounded-2xl font-bold border border-stone-100 shadow-sm active:scale-95 transition-all dark:bg-stone-800/80 dark:border-stone-700 dark:text-stone-200"
                aria-haspopup="dialog"
                aria-expanded={isPetManagerOpen}
              >
                LEMMIKIT
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="text-[10px] bg-white/60 backdrop-blur-md text-stone-500 px-4 py-2 rounded-2xl font-bold border border-stone-100 shadow-sm active:scale-95 transition-all dark:bg-stone-800/80 dark:border-stone-700 dark:text-stone-200"
                aria-label={theme === "dark" ? "Vaihda vaaleaan teemaan" : "Vaihda tummaan teemaan"}
              >
                {theme === "dark" ? "☀️ VAALEA" : "🌙 TUMMA"}
              </button>
            </div>
            <button
              onClick={() => void handleLogout()}
              className="text-[10px] bg-white/50 backdrop-blur-md text-stone-400 px-4 py-2 rounded-2xl font-bold border border-stone-100 shadow-sm active:scale-95 transition-all dark:bg-stone-800/80 dark:border-stone-700 dark:text-stone-200"
            >
              LOGOUT
            </button>
          </div>

          <div className="w-16 h-16 bg-gradient-to-br from-orange-400 to-orange-600 rounded-[2rem] shadow-xl shadow-orange-200 flex items-center justify-center text-3xl mb-4">
            {SPECIES_OPTIONS.find((s) => s.value === activePet?.species)?.icon || "🐾"}
          </div>
          <h1 className="text-3xl font-black text-stone-900 tracking-tight leading-none dark:text-white">
            {activePet?.name || "Pet Ponderings"}
          </h1>
          <p className="text-stone-400 text-[10px] uppercase tracking-[0.2em] font-bold mt-3 dark:text-stone-300">
            {session.user.email}
          </p>
        </header>

        <main className="grid gap-8">
          <div className={`space-y-8 ${activeView === "diary" ? "block" : "hidden"} lg:block`}>
            {/* STATS-KORTIT */}
            <section className="no-print animate-in fade-in slide-in-from-bottom-4 duration-700">
              <Stats entries={entries} petSpecies={activePet?.species} />
            </section>

            {/* FILTTERIT */}
            <section className="no-print space-y-2">
              <h3 className="flex items-center gap-1.5 px-2 text-[10px] font-black text-stone-400 uppercase tracking-[0.15em] dark:text-stone-400">
                <span>🔍</span> Suodata merkintöjä
              </h3>
              <div className="rounded-[1.75rem] border border-stone-200/80 bg-white p-2 shadow-sm dark:border-stone-700 dark:bg-stone-900">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { id: 'all', label: 'Kaikki', icon: '✨' },
                    { id: 'poop', label: 'Uloste', icon: '💩' },
                    { id: 'shed', label: 'Takin vaihto', icon: '🦎', reptileOnly: true },
                    { id: 'calcium', label: 'Kalsium', icon: '🦴', reptileOnly: true },
                    { id: 'vitamin', label: 'Vitamiini', icon: '💊', reptileOnly: true },
                    { id: 'calciumD3', label: 'Kalsium D3', icon: '☀️', reptileOnly: true },
                    { id: 'brumating', label: 'Lepo', icon: '❄️', reptileOnly: true },
                    { id: 'water', label: 'Vesi', icon: '💧' },
                    { id: 'medication', label: 'Lääkkeet', icon: '💉' },
                    ...speciesCareFilterOptions
                  ]
                  .filter(f => !('reptileOnly' in f) || activePet?.species === 'lizard' || activePet?.species === 'snake')
                  .map((f) => (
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
                  imageFolder={activePetId || undefined}
                  petSpecies={activePet?.species}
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
              <FoodGuide userId={session.user.id} petId={activePetId} petName={activePet?.name} petSpecies={activePet?.species} />
            </section>
          </div>

          <section className={`no-print ${activeView === "food-guide" ? "block" : "hidden"} lg:hidden`}>
            <FoodGuide userId={session.user.id} petId={activePetId} petName={activePet?.name} petSpecies={activePet?.species} />
          </section>
        </main>
      </div>
      <section className="hidden print-area mx-auto max-w-[1120px] px-3 pb-8 pt-6 sm:px-6">
        <PrintableReport
          entries={reportEntries}
          dateFrom={reportFrom}
          dateTo={reportTo}
          petName={activePet?.name || "Pet Ponderings"}
          ownerEmail={session.user.email}
          petSpecies={activePet?.species}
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
            onClick={() => (activePetId ? setIsEntryFormOpen(true) : setIsPetManagerOpen(true))}
            disabled={Boolean(editingId)}
            className="rounded-2xl bg-orange-600 px-4 py-3 text-[11px] font-black uppercase tracking-wider text-white shadow-md shadow-orange-200 transition hover:bg-orange-700 active:scale-95 disabled:cursor-not-allowed disabled:bg-stone-400 disabled:shadow-none"
          >
            {editingId ? "Muokkaus käynnissä" : activePetId ? "Tee merkintä" : "Luo lemmikki"}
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
      {activeView === "diary" && (
        <button
          type="button"
          onClick={() => (activePetId ? setIsEntryFormOpen(true) : setIsPetManagerOpen(true))}
          disabled={Boolean(editingId)}
          className="no-print fixed bottom-6 left-1/2 z-30 hidden -translate-x-1/2 rounded-full bg-orange-600 px-7 py-3 text-sm font-black uppercase tracking-wider text-white shadow-2xl shadow-orange-300/40 transition hover:bg-orange-700 active:scale-95 disabled:cursor-not-allowed disabled:bg-stone-400 disabled:shadow-none lg:block"
        >
          {editingId ? "Muokkaus käynnissä" : activePetId ? "Tee merkintä" : "Luo lemmikki"}
        </button>
      )}
      {isPetManagerOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-stone-950/55 p-3 pt-16 sm:p-6 sm:pt-20"
          onClick={() => setIsPetManagerOpen(false)}
          role="presentation"
        >
          <section
            className="w-full max-w-2xl"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Lemmikkien hallinta"
          >
            <div className="mb-3 flex justify-end">
              <button
                type="button"
                onClick={() => setIsPetManagerOpen(false)}
                className="rounded-full bg-white px-4 py-2 text-[10px] font-black uppercase tracking-widest text-stone-600 shadow-sm transition hover:bg-stone-100 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
              >
                Sulje
              </button>
            </div>
            <PetManager
              pets={pets}
              activePetId={activePetId}
              isLoading={isPetsLoading}
              isCreating={isCreatingPet}
              error={petError}
              notice={petNotice}
              onSelectPet={selectPet}
              onCreatePet={createPetAndClose}
            />
          </section>
        </div>
      )}
      {isEntryFormOpen && !editingId && activePetId && (
        <div
          className="no-print fixed inset-0 z-40 flex items-end justify-center overflow-y-auto bg-stone-950/55 p-2 sm:p-4 lg:items-center lg:p-6"
          onClick={() => setIsEntryFormOpen(false)}
        >
          <section
            className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-[2.5rem] border border-white bg-white p-5 shadow-2xl shadow-stone-900/35 sm:p-8 dark:border-stone-700 dark:bg-stone-900"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between gap-3">
              <h2 className="text-xl font-black italic tracking-tight text-stone-800 dark:text-stone-100">
                Mitä lemmikille kuuluu?
              </h2>
              <button
                type="button"
                onClick={() => setIsEntryFormOpen(false)}
                className="rounded-full bg-stone-100 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-stone-600 transition hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
              >
                Sulje
              </button>
            </div>
            <EntryForm onAdd={addEntry} imageFolder={activePetId} petSpecies={activePet?.species} />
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
              petName={activePet?.name || "Pet Ponderings"}
              ownerEmail={session.user.email}
              petSpecies={activePet?.species}
            />
          </section>,
          reportPreviewContainer
        )}
    </div>
  )
}

export default App