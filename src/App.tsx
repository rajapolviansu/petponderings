import { useEffect, useMemo, useRef, useState } from "react"
import { getRecentFoods, loadHiddenFoods, saveHiddenFoods } from "./utils/recentFoods"
import { createPortal } from "react-dom"
import { DiaryEntry, Pet, SPECIES_OPTIONS, PetSpecies, SPECIES_CARE_CATEGORIES } from "./types"
import EntryForm from "./components/EntryForm"
import EntryList from "./components/EntryList"
import Stats from "./components/Stats"
import Login from "./components/Login"
import PrintableReport from "./components/PrintableReport"
import FoodGuide from "./components/FoodGuide"
import PetManager from "./components/PetManager"
import PetDetailsModal from "./components/PetDetailsModal"
import { PawIcon } from "./components/PawIcon"
import { Glyph } from "./components/icons"
import { ReportIcon, PawOutlineIcon, GearIcon, SunOutlineIcon, MoonOutlineIcon, PencilIcon } from "./components/NavIcons"
import Settings from "./components/Settings"
import OfflineBanner from "./components/OfflineBanner"
import PoopReminderBanner from "./components/PoopReminderBanner"
import ConfirmDialog from "./components/ConfirmDialog"
import {
  ApiError,
  ApiUser,
  authApi,
  describeApiError,
  entriesApi,
  petsApi,
  setUnauthorizedHandler,
  UserSettingsPayload
} from "./apiClient"
import { connectRealtime, disconnectRealtime, joinPetRoom, onRealtimeChange } from "./realtimeClient"
import { useOnlineStatus } from "./hooks/useOnlineStatus"
import { useRealtimeChange } from "./hooks/useRealtimeChange"
import { clearOfflineDataForUser } from "./offline/db"
import { cacheEntries, cachePets, readCachedEntries, readCachedPets } from "./offline/cache"
import { countQueuedMutations, enqueueMutation, outboxEvents } from "./offline/outbox"
import { flushOutbox } from "./offline/syncOutbox"
import { useTranslation } from "./i18n/useTranslation"
import { setLanguage } from "./i18n/language"
import { setTimeFormat } from "./i18n/timeFormat"
import { Theme, THEME_STORAGE_KEY, applyThemeToDocument, isDarkBased, isTheme } from "./theme"
import "./styles.css"

const getInitialTheme = (): Theme => {
  if (typeof window === "undefined") return "light"

  const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY)
  if (isTheme(savedTheme)) {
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

type AuthUser = ApiUser
type Session = { user: AuthUser } | null

/** Keeps the app's language/time-format stores in sync with the user's saved profile. */
const applyUserPreferences = (user: AuthUser) => {
  setLanguage(user.language)
  setTimeFormat(user.timeFormat)
}

const getInitialResetToken = (): string | null => {
  if (typeof window === "undefined") return null
  return new URLSearchParams(window.location.search).get("reset_token")
}

const ACTIVE_PET_STORAGE_KEY_PREFIX = "pp-active-pet-"

// Remembers the last pet selected per account, so a page refresh (or reopening
// the app later) lands back on that pet instead of always falling back to the
// first one in the list.
const getStoredActivePetId = (userId: string): string | null => {
  if (typeof window === "undefined") return null
  return window.localStorage.getItem(`${ACTIVE_PET_STORAGE_KEY_PREFIX}${userId}`)
}

const storeActivePetId = (userId: string, petId: string | null) => {
  if (typeof window === "undefined") return
  const key = `${ACTIVE_PET_STORAGE_KEY_PREFIX}${userId}`
  if (petId) {
    window.localStorage.setItem(key, petId)
  } else {
    window.localStorage.removeItem(key)
  }
}

const VIEW_QUERY_PARAM = "view"

// Mirrored in the URL so a reload (or a shared/bookmarked link) lands back on
// the mobile tab the user was actually on, instead of always resetting to diary.
const getInitialView = (): "diary" | "food-guide" => {
  if (typeof window === "undefined") return "diary"
  return new URLSearchParams(window.location.search).get(VIEW_QUERY_PARAM) === "food-guide"
    ? "food-guide"
    : "diary"
}

function App() {
  const { t, language } = useTranslation()
  const isOnline = useOnlineStatus()
  const [pendingSyncCount, setPendingSyncCount] = useState(0)
  const [session, setSession] = useState<Session>(null)
  const [resetToken, setResetToken] = useState<string | null>(() => getInitialResetToken())
  const [theme, setTheme] = useState<Theme>(() => getInitialTheme())
  const [pets, setPets] = useState<Pet[]>([])
  const [activePetId, setActivePetId] = useState<string | null>(null)
  // Tagged with its pet so a pet switch never applies (or saves) another pet's list.
  const [hiddenFoodsState, setHiddenFoodsState] = useState<{ petId: string; foods: string[] } | null>(null)
  const hiddenFoods = useMemo(
    () => (hiddenFoodsState && hiddenFoodsState.petId === activePetId ? hiddenFoodsState.foods : loadHiddenFoods(activePetId)),
    [hiddenFoodsState, activePetId]
  )
  // The pets realtime listener below doesn't re-subscribe on every
  // pet switch (its effect only depends on the set of pet ids, not which one is
  // active), so it needs this ref to read the *current* active pet instead of
  // whatever was active when the listener was registered.
  const activePetIdRef = useRef(activePetId)
  activePetIdRef.current = activePetId
  // loadPets/fetchEntries can each be triggered from more than one independent source at once
  // (the outbox-flush-on-reconnect effect, a realtime change, a plain mount/pet-switch) — these
  // counters let every call tell whether a newer call has since started, so a slow response from
  // an older call can never clobber state with data staler than what a newer call already applied.
  const petsRequestIdRef = useRef(0)
  const entriesRequestIdRef = useRef(0)
  const [entries, setEntries] = useState<DiaryEntry[]>([])
  const [entriesRefreshToken, setEntriesRefreshToken] = useState(0)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [filter, setFilter] = useState<
    'all' | 'poop' | 'shed' | 'calcium' | 'vitamin' | 'calciumD3' | 'brumating' | 'water' | 'medication' | `care:${string}`
  >('all')
  const [filterOpen, setFilterOpen] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [isPetsLoading, setIsPetsLoading] = useState(false)
  const [isCreatingPet, setIsCreatingPet] = useState(false)
  const [deletingPetId, setDeletingPetId] = useState<string | null>(null)
  const [pendingDeletePetId, setPendingDeletePetId] = useState<string | null>(null)
  const [pendingDeleteEntryId, setPendingDeleteEntryId] = useState<string | null>(null)
  const [petError, setPetError] = useState<string | null>(null)
  const [petNotice, setPetNotice] = useState<string | null>(null)
  const [reportPreviewWindow, setReportPreviewWindow] = useState<Window | null>(null)
  const [reportPreviewContainer, setReportPreviewContainer] = useState<HTMLElement | null>(null)
  const [activeView, setActiveView] = useState<"diary" | "food-guide">(() => getInitialView())
  const [isEntryFormOpen, setIsEntryFormOpen] = useState(false)
  const [isPetManagerOpen, setIsPetManagerOpen] = useState(false)
  const [isPetDetailsOpen, setIsPetDetailsOpen] = useState(false)
  const [isSavingPetDetails, setIsSavingPetDetails] = useState(false)
  const [petDetailsError, setPetDetailsError] = useState<string | null>(null)
  const [isPetPhotoBusy, setIsPetPhotoBusy] = useState(false)
  const [petPhotoError, setPetPhotoError] = useState<string | null>(null)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isReportOpen, setIsReportOpen] = useState(false)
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

  // Auth handling: the session is read from the httpOnly cookie via the backend.
  useEffect(() => {
    let cancelled = false
    authApi
      .getSession()
      .then(({ user }) => {
        if (cancelled) return
        if (user) applyUserPreferences(user)
        setSession(user ? { user } : null)
      })
      .catch(() => {
        if (!cancelled) setSession(null)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // An expired cookie session only surfaces as a 401 on a data call — return to
  // the login view then, rather than leaving the view stuck repeating the error.
  useEffect(() => {
    setUnauthorizedHandler(() => setSession(null))
    return () => setUnauthorizedHandler(null)
  }, [])

  // The realtime socket carries no auth of its own beyond the session cookie
  // it's opened with, so it tracks login state directly rather than reusing
  // isOnline (a stale WS connection could otherwise keep delivering another
  // user's room events for a moment after logout).
  useEffect(() => {
    if (session?.user?.id) {
      connectRealtime()
    } else {
      disconnectRealtime()
    }
  }, [session?.user?.id])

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

  /** Returns null on success, or a message to show in the Settings modal on failure. */
  const handleSaveSettings = async (settings: UserSettingsPayload): Promise<string | null> => {
    try {
      const { user } = await authApi.updateSettings(settings)
      applyUserPreferences(user)
      setSession({ user })
      return null
    } catch (err) {
      return describeApiError(err, t("settings.saveFailed"))
    }
  }

  /** Returns null on success (the session is ended), or a message to show in the Settings modal. */
  const handleDeleteAccount = async (password: string): Promise<string | null> => {
    const userId = session?.user?.id
    try {
      await authApi.deleteAccount(password)
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) return t("settings.deleteAccountWrongPassword")
      return describeApiError(err, t("settings.deleteAccountFailed"))
    }
    if (userId) await clearOfflineDataForUser(userId).catch(() => undefined)
    setIsSettingsOpen(false)
    setSession(null)
    return null
  }

  const refreshPendingSyncCount = async (userId: string) => {
    const count = await countQueuedMutations(userId)
    setPendingSyncCount(count)
  }

  // The pending-sync counter is always per user — a logged-out or switched user never
  // sees another account's queued count.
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

  // When the connection returns OR the auth session settles (either can happen first on
  // startup), drain the queued mutations and refetch, layering fresh data over anything
  // changed while offline. flushOutbox is always scoped to the current user, so another
  // account's queued writes are never replayed here.
  useEffect(() => {
    const userId = session?.user?.id
    if (!isOnline || !userId) return

    let cancelled = false
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    const sync = async () => {
      const { dropped, remaining } = await flushOutbox(userId)
      if (cancelled) return
      setPendingSyncCount(remaining)

      // A transient failure (e.g. a 5xx) stops the flush and leaves mutations queued;
      // try again later instead of waiting for the next reconnect.
      if (remaining > 0) retryTimer = setTimeout(() => void sync(), 30_000)

      // Unrecoverable mutations are removed from the queue, so without a notice the
      // offline edit would just vanish without the user ever knowing.
      if (dropped > 0) {
        setPetNotice(dropped === 1 ? t("app.syncDroppedOne") : t("app.syncDroppedOther", { count: dropped }))
      }

      // Skip the refetch when no pet is known yet in this render (i.e. the very first
      // load after mount/login): the session-start effect below already owns that
      // fetch and correctly restores the remembered pet from storage. Calling loadPets
      // again here with a stale, pet-agnostic closure would just race it — and since
      // this effect's call is always issued later (after the await above), the
      // "last call wins" rule in loadPets would let it override the correct restore
      // with a fallback to the first pet in the list.
      if (activePetId) {
        await loadPets(activePetId)
        await fetchEntries(activePetId)
      }
    }
    void sync()

    return () => {
      cancelled = true
      if (retryTimer) clearTimeout(retryTimer)
    }
  }, [isOnline, session?.user?.id])

  // Fetch the user's pets once the session is active.
  useEffect(() => {
    const userId = session?.user?.id
    if (userId) {
      void loadPets(getStoredActivePetId(userId) ?? undefined)
      return
    }

    setPets([])
    setActivePetId(null)
    setEntries([])
  }, [session])

  // Keep the remembered pet in sync with whichever one is actually active,
  // whether that's from a manual switch or loadPets falling back to another
  // pet (e.g. the remembered one was deleted).
  useEffect(() => {
    const userId = session?.user?.id
    if (!userId) return
    storeActivePetId(userId, activePetId)
  }, [session?.user?.id, activePetId])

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
    void fetchEntries(activePetId, () => !cancelled)

    return () => {
      cancelled = true
    }
  }, [session?.user?.id, activePetId, entriesRefreshToken])

  // Bumping the token re-runs the effect above instead of calling
  // fetchEntries directly, so a realtime change still goes through the same
  // "cancelled" guard as the initial load (e.g. a stale response can't land
  // after the user has since switched pets).
  useRealtimeChange(activePetId, ["entries"], () => setEntriesRefreshToken((token) => token + 1))

  // pets changes broadcast to the pet's own room, so every pet the user
  // currently has needs to be joined — not just the active one — to notice
  // e.g. a pet being renamed or deleted from another of their devices.
  useEffect(() => {
    const userId = session?.user?.id
    if (!userId || pets.length === 0) return

    let cancelled = false
    const leaveRooms = pets.map((pet) => joinPetRoom(pet.id))
    const unsubscribe = onRealtimeChange((message) => {
      if (cancelled) return
      if (message.table === "pets") {
        void loadPets(activePetIdRef.current ?? undefined)
      }
    })

    return () => {
      cancelled = true
      unsubscribe()
      leaveRooms.forEach((leaveRoom) => leaveRoom())
    }
  }, [session?.user?.id, pets.map((pet) => pet.id).join(",")])

  useEffect(() => {
    applyThemeToDocument(document, theme)
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  }, [theme])

  useEffect(() => {
    const url = new URL(window.location.href)
    if (activeView === "food-guide") {
      url.searchParams.set(VIEW_QUERY_PARAM, "food-guide")
    } else {
      url.searchParams.delete(VIEW_QUERY_PARAM)
    }
    window.history.replaceState({}, "", url.toString())
  }, [activeView])

  const applyCachedPets = async (userId: string, preferredPetId: string | undefined, isLatest: () => boolean) => {
    const cachedPets = await readCachedPets(userId)
    if (!isLatest()) return
    setPets(cachedPets)
    setActivePetId((currentPetId) => {
      if (preferredPetId && cachedPets.some((pet) => pet.id === preferredPetId)) return preferredPetId
      if (currentPetId && cachedPets.some((pet) => pet.id === currentPetId)) return currentPetId
      return cachedPets[0]?.id ?? null
    })
  }

  /**
   * A newer loadPets call always reflects server state at least as fresh as any older call's, so
   * whichever call was issued *last* wins — regardless of which call's response actually lands
   * last. Without this, e.g. the outbox-flush-on-reconnect reconciliation fetch could be overwritten
   * by a slower-to-resolve fetch that a realtime "pets changed" event triggered just before it.
   */
  async function loadPets(preferredPetId?: string) {
    const userId = session?.user?.id
    if (!userId) return

    const requestId = ++petsRequestIdRef.current
    const isLatest = () => requestId === petsRequestIdRef.current

    setIsPetsLoading(true)
    setPetError(null)

    if (!isOnline) {
      await applyCachedPets(userId, preferredPetId, isLatest)
      if (isLatest()) setIsPetsLoading(false)
      return
    }

    try {
      const nextPets = await petsApi.list()
      if (!isLatest()) return
      setPets(nextPets)
      try {
        await cachePets(userId, nextPets)
      } catch (cacheErr: any) {
        console.warn("Lemmikkien tallennus välimuistiin epäonnistui:", cacheErr.message)
      }
      if (!isLatest()) return
      setActivePetId((currentPetId) => {
        if (preferredPetId && nextPets.some((pet) => pet.id === preferredPetId)) return preferredPetId
        if (currentPetId && nextPets.some((pet) => pet.id === currentPetId)) return currentPetId
        return nextPets[0]?.id ?? null
      })
    } catch (err: any) {
      const cachedPets = await readCachedPets(userId)
      if (cachedPets.length > 0) {
        console.warn("Lemmikkien haku epäonnistui, näytetään välimuistista:", err.message)
        if (isLatest()) setPetError(t("app.showingCachedData"))
        await applyCachedPets(userId, preferredPetId, isLatest)
      } else {
        console.error("Virhe lemmikkejä haettaessa:", err.message)
        if (isLatest()) {
          setPetError(describeApiError(err, t("app.loadPetsFailed")))
          setPets([])
          setActivePetId(null)
          setEntries([])
        }
      }
    } finally {
      if (isLatest()) setIsPetsLoading(false)
    }
  }

  /**
   * Same "last issued wins" reasoning as loadPets above — fetchEntries can be triggered
   * independently by the outbox-flush-on-reconnect effect, a realtime "entries changed" event, or
   * a plain pet switch, and these can end up in flight together. shouldApplyResult still guards
   * against this specific call's own effect having been cleaned up (e.g. the pet changed again);
   * the requestId guard additionally covers a *different* call having superseded this one.
   */
  async function fetchEntries(petId: string, shouldApplyResult: () => boolean = () => true) {
    const userId = session?.user?.id
    if (!userId) return

    const requestId = ++entriesRequestIdRef.current
    const isLatest = () => requestId === entriesRequestIdRef.current && shouldApplyResult()

    if (!isOnline) {
      const cachedEntries = await readCachedEntries(userId, petId)
      if (isLatest()) setEntries(cachedEntries)
      return
    }

    try {
      const nextEntries = await entriesApi.list(petId)
      if (!isLatest()) return

      setEntries(nextEntries)
      try {
        await cacheEntries(userId, petId, nextEntries)
      } catch (cacheErr: any) {
        console.warn("Merkintöjen tallennus välimuistiin epäonnistui:", cacheErr.message)
      }
    } catch (err: any) {
      console.error("Virhe tietoja haettaessa, näytetään välimuistista:", err.message)
      const cachedEntries = await readCachedEntries(userId, petId)
      if (isLatest()) setEntries(cachedEntries)
    }
  }

  const createPet = async (
    name: string,
    species: PetSpecies,
    breed: string,
    age: number | null
  ) => {
    const userId = session?.user?.id
    if (!userId) {
      alert(t("app.sessionExpiredAlert"))
      return false
    }

    setIsCreatingPet(true)
    setPetError(null)
    setPetNotice(null)

    try {
      const pet = await petsApi.create(name, species, breed, age)

      await loadPets(pet.id)
      return true
    } catch (err: any) {
      console.error("Lemmikin luonti epäonnistui:", err.message)
      setPetError(describeApiError(err, t("app.createPetFailed")))
      return false
    } finally {
      setIsCreatingPet(false)
    }
  }

  const handleUpdatePet = async (updates: { species: PetSpecies; breed: string; age: number | null; notes: string }) => {
    if (!activePetId) return false

    setIsSavingPetDetails(true)
    setPetDetailsError(null)

    try {
      await petsApi.update(activePetId, updates)
      await loadPets(activePetId)
      return true
    } catch (err: any) {
      console.error("Lemmikin tietojen tallennus epäonnistui:", err.message)
      setPetDetailsError(describeApiError(err, t("petDetails.saveFailed")))
      return false
    } finally {
      setIsSavingPetDetails(false)
    }
  }

  const handleUploadPetPhoto = async (file: File) => {
    if (!activePetId) return

    setIsPetPhotoBusy(true)
    setPetPhotoError(null)

    try {
      await petsApi.uploadPhoto(activePetId, file)
      await loadPets(activePetId)
    } catch (err: any) {
      console.error("Lemmikin kuvan tallennus epäonnistui:", err.message)
      setPetPhotoError(describeApiError(err, t("petDetails.photoFailed")))
    } finally {
      setIsPetPhotoBusy(false)
    }
  }

  const handleRemovePetPhoto = async () => {
    if (!activePetId) return

    setIsPetPhotoBusy(true)
    setPetPhotoError(null)

    try {
      await petsApi.removePhoto(activePetId)
      await loadPets(activePetId)
    } catch (err: any) {
      console.error("Lemmikin kuvan poisto epäonnistui:", err.message)
      setPetPhotoError(describeApiError(err, t("petDetails.photoFailed")))
    } finally {
      setIsPetPhotoBusy(false)
    }
  }

  const requestDeletePet = (petId: string) => {
    const userId = session?.user?.id
    if (!userId) {
      alert(t("app.sessionExpiredAlert"))
      return
    }

    setPendingDeletePetId(petId)
  }

  const confirmDeletePet = async () => {
    const petId = pendingDeletePetId
    if (!petId) return
    setPendingDeletePetId(null)

    // The dialog stays open until the user acts on it, so the session checked in
    // requestDeletePet may have since expired — recheck rather than trust it here.
    if (!session?.user?.id) {
      alert(t("app.sessionExpiredAlert"))
      return
    }

    setDeletingPetId(petId)
    setPetError(null)
    setPetNotice(null)

    try {
      await petsApi.remove(petId)
      await loadPets()
    } catch (err: any) {
      console.error("Lemmikin poisto epäonnistui:", err.message)
      setPetError(describeApiError(err, t("app.deletePetFailed")))
    } finally {
      setDeletingPetId(null)
    }
  }

  const selectPet = (petId: string) => {
    setActivePetId(petId)
    setIsPetManagerOpen(false)
  }

  const createPetAndClose = async (
    name: string,
    species: PetSpecies,
    breed: string,
    age: number | null
  ) => {
    const wasCreated = await createPet(name, species, breed, age)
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

  /**
   * Returns whether the entry was actually persisted (locally queued counts
   * as persisted). EntryForm relies on this to decide whether it's safe to
   * clear its fields and start a fresh draft — resetting after a save that
   * silently failed would discard what the user typed with no way back.
   */
  const addEntry = async (entry: DiaryEntry): Promise<boolean> => {
    const userId = session?.user?.id
    if (!userId || !activePetId) {
      alert(t("app.selectPetBeforeSave"))
      return false
    }

    unhideFood(entry.food)

    if (!isOnline) {
      await queueEntryInsert(entry, userId, activePetId)
      return true
    }

    try {
      const created = await entriesApi.create(activePetId, entry)
      setEntries((prev) => [created, ...prev])
      returnToDiaryHome()
      return true
    } catch (err: any) {
      if (!navigator.onLine) {
        await queueEntryInsert(entry, userId, activePetId)
        return true
      }
      alert(t("app.saveFailedAlert", { message: describeApiError(err) }))
      return false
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

  /** See addEntry's doc comment — same "did it actually persist" contract. */
  const updateEntry = async (updated: DiaryEntry): Promise<boolean> => {
    const userId = session?.user?.id
    if (!userId || !activePetId) {
      alert(t("app.selectPetBeforeUpdate"))
      return false
    }

    unhideFood(updated.food)

    if (!isOnline) {
      await queueEntryUpdate(updated, userId, activePetId)
      return true
    }

    try {
      // The route scopes the update to the active pet, and the server answers 404 if
      // the entry belongs to another pet — the same guard as the previous pet_id filter.
      const saved = await entriesApi.update(activePetId, updated.id, updated)
      // A brand-new entry can reach here already saved server-side (EntryForm
      // creates it early so an image has an entry row to attach to before the
      // rest of the form is submitted) without ever going through addEntry,
      // so it may not be in local state yet — upsert instead of assuming a match.
      setEntries((prev) => (prev.some((e) => e.id === saved.id) ? prev.map((e) => (e.id === saved.id ? saved : e)) : [saved, ...prev]))
      setEditingId(null)
      returnToDiaryHome(true)
      return true
    } catch (err: any) {
      if (!navigator.onLine) {
        await queueEntryUpdate(updated, userId, activePetId)
        return true
      }
      alert(t("app.updateFailedAlert", { message: describeApiError(err) }))
      return false
    }
  }

  const queueEntryDelete = async (id: string, userId: string, petId: string) => {
    const nextEntries = entries.filter((entry) => entry.id !== id)
    setEntries(nextEntries)
    await cacheEntries(userId, petId, nextEntries)
    await enqueueMutation({ kind: "entry-delete", userId, petId, entryId: id })
    await refreshPendingSyncCount(userId)
  }

  const requestDeleteEntry = (id: string) => {
    const userId = session?.user?.id
    if (!userId || !activePetId) {
      alert(t("app.selectPetBeforeDelete"))
      return
    }

    setPendingDeleteEntryId(id)
  }

  const confirmDeleteEntry = async () => {
    const id = pendingDeleteEntryId
    const userId = session?.user?.id
    if (!id || !userId || !activePetId) return
    setPendingDeleteEntryId(null)

    if (!isOnline) {
      await queueEntryDelete(id, userId, activePetId)
      return
    }

    try {
      await entriesApi.remove(activePetId, id)
      setEntries((prev) => prev.filter((entry) => entry.id !== id))
    } catch (err: any) {
      if (!navigator.onLine) {
        await queueEntryDelete(id, userId, activePetId)
        return
      }
      alert(t("app.deleteFailedAlert", { message: describeApiError(err) }))
    }
  }

  // Filtering logic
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

  // Show either the first few or all
  const displayedEntries = showAll ? filteredEntries : filteredEntries.slice(0, 3)
  const reportEntries = [...entries]
    .filter((entry) => {
      if (reportFrom && entry.date < reportFrom) return false
      if (reportTo && entry.date > reportTo) return false
      return true
    })
    .sort((a, b) => a.date.localeCompare(b.date))
  const activePet = activePetId ? pets.find((pet) => pet.id === activePetId) ?? null : null
  const recentFoods = useMemo(() => getRecentFoods(entries, hiddenFoods), [entries, hiddenFoods])

  const hideRecentFood = (food: string) => {
    if (!activePetId || hiddenFoods.includes(food)) return
    const next = [...hiddenFoods, food]
    setHiddenFoodsState({ petId: activePetId, foods: next })
    saveHiddenFoods(activePetId, next)
  }

  const unhideFood = (food: string | undefined) => {
    const trimmed = food?.trim()
    if (!activePetId || !trimmed || !hiddenFoods.includes(trimmed)) return
    const next = hiddenFoods.filter((hidden) => hidden !== trimmed)
    setHiddenFoodsState({ petId: activePetId, foods: next })
    saveHiddenFoods(activePetId, next)
  }
  const speciesCareFilterOptions = (SPECIES_CARE_CATEGORIES[activePet?.species as PetSpecies] ?? []).map(
    (category) => ({ id: `care:${category.key}` as const, label: t(category.labelKey), icon: category.icon })
  )
  const filterOptions = [
    { id: 'all', label: t("tags.all"), icon: '✨' },
    { id: 'poop', label: t("tags.poop"), icon: '💩' },
    { id: 'shed', label: t("tags.shed"), icon: '🦎', reptileOnly: true },
    { id: 'calcium', label: t("tags.calcium"), icon: '🦴', reptileOnly: true },
    { id: 'vitamin', label: t("tags.vitamin"), icon: '💊', reptileOnly: true },
    { id: 'calciumD3', label: t("tags.calciumD3"), icon: '☀️', reptileOnly: true },
    { id: 'brumating', label: t("tags.brumating"), icon: '❄️', reptileOnly: true },
    { id: 'water', label: t("tags.water"), icon: '💧', hiddenFor: ['dog', 'cat'] },
    { id: 'medication', label: t("tags.medication"), icon: '💉' },
    ...speciesCareFilterOptions
  ]
    .filter(f => !('reptileOnly' in f) || activePet?.species === 'lizard')
    .filter(f => !('hiddenFor' in f) || !f.hiddenFor?.includes(activePet?.species as PetSpecies))
  const activeFilterLabel = filterOptions.find((f) => f.id === filter)?.label ?? ''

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
      "pet-report-preview",
      "width=980,height=880,resizable=yes,scrollbars=yes"
    )

    if (!popupWindow) {
      alert(t("app.previewWindowBlocked"))
      return null
    }

    popupWindow.document.documentElement.lang = language
    popupWindow.document.title = t("app.reportPopupTitle")
    popupWindow.document.head.innerHTML = ""
    popupWindow.document.body.innerHTML = ""
    popupWindow.document.body.className = "bg-agama-bg text-stone-800 dark:bg-stone-950 dark:text-stone-100"
    applyThemeToDocument(popupWindow.document, theme)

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
    setTheme((previous) => (isDarkBased(previous) ? "light" : "dark"))
  }

  useEffect(() => {
    if (!reportPreviewWindow || reportPreviewWindow.closed) return

    applyThemeToDocument(reportPreviewWindow.document, theme)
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
        onAuthenticated={(user) => {
          // Only apply the account's saved time format here. The language is left
          // alone: the user may have just picked a different one on the login
          // screen, and applyUserPreferences would immediately stomp that choice
          // with the account's stored default. Instead, persist the login-screen
          // choice to the account so it's the one loaded next time, too.
          setTimeFormat(user.timeFormat)
          if (user.language !== language) {
            void authApi.updateSettings({ language })
          }
          setSession({ user })
        }}
      />
    )
  }

  return (
    <div className="halloween-backdrop min-h-dvh bg-agama-bg text-stone-800 font-sans transition-colors selection:bg-orange-200 dark:bg-stone-950 dark:text-stone-100 dark:selection:bg-orange-500/40">
      <div className="mx-auto max-w-[1120px] px-3 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-0 sm:p-6 sm:pb-[calc(6rem+env(safe-area-inset-bottom))]">
        <OfflineBanner isOnline={isOnline} pendingSyncCount={pendingSyncCount} />
        <PoopReminderBanner entries={entries} petId={activePetId} petName={activePet?.name} petSpecies={activePet?.species} />

        {/* HEADER */}
        <header className="no-print mb-10 pt-8 flex flex-col items-center text-center">
          <nav aria-label={t("app.menuAria")} className="mb-6 flex w-full items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsReportOpen(true)}
              aria-label={t("app.reportHeading")}
              className="flex h-9 items-center justify-center gap-1.5 rounded-2xl border border-stone-100 bg-surface/60 px-2 text-stone-500 shadow-sm backdrop-blur-md transition-all active:scale-95 dark:border-stone-700 dark:bg-stone-800/80 dark:text-stone-200 lg:px-3"
            >
              <ReportIcon className="h-5 w-5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => setIsPetManagerOpen(true)}
              className="flex h-9 items-center justify-center gap-1.5 rounded-2xl border border-stone-100 bg-surface/60 px-2 text-stone-500 shadow-sm backdrop-blur-md transition-all active:scale-95 dark:border-stone-700 dark:bg-stone-800/80 dark:text-stone-200 lg:px-3"
            >
              <PawOutlineIcon className="h-5 w-5 shrink-0" />
              <span className="sr-only text-[10px] font-bold uppercase tracking-wider whitespace-nowrap lg:not-sr-only">
                {t("app.petsButton")}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="flex h-9 items-center justify-center gap-1.5 rounded-2xl border border-stone-100 bg-surface/60 px-2 text-stone-500 shadow-sm backdrop-blur-md transition-all active:scale-95 dark:border-stone-700 dark:bg-stone-800/80 dark:text-stone-200 lg:px-3"
            >
              <GearIcon className="h-5 w-5 shrink-0" />
              <span className="sr-only text-[10px] font-bold uppercase tracking-wider whitespace-nowrap lg:not-sr-only">
                {t("app.settingsButton")}
              </span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 items-center justify-center gap-1.5 rounded-2xl border border-stone-100 bg-surface/60 px-2 text-stone-500 shadow-sm backdrop-blur-md transition-all active:scale-95 dark:border-stone-700 dark:bg-stone-800/80 dark:text-stone-200 lg:px-3"
              aria-label={isDarkBased(theme) ? t("common.themeAriaToLight") : t("common.themeAriaToDark")}
            >
              {isDarkBased(theme) ? (
                <SunOutlineIcon className="h-5 w-5 shrink-0" />
              ) : (
                <MoonOutlineIcon className="h-5 w-5 shrink-0" />
              )}
              <span className="sr-only text-[10px] font-bold uppercase tracking-wider whitespace-nowrap lg:not-sr-only">
                {isDarkBased(theme) ? t("common.themeToLight") : t("common.themeToDark")}
              </span>
            </button>
          </nav>

          <div className="w-16 h-16 overflow-hidden bg-gradient-to-br from-orange-400 to-orange-600 rounded-[2rem] flex items-center justify-center text-3xl mb-4">
            {activePet?.photo_url ? (
              <img
                src={activePet.photo_url}
                alt={t("petDetails.photoAlt", { name: activePet.name })}
                className="h-full w-full object-cover"
              />
            ) : (
              SPECIES_OPTIONS.find((s) => s.value === activePet?.species)?.icon ?? (
                <PawIcon className="h-8 w-8 text-white" />
              )
            )}
          </div>
          <h1 className="text-3xl font-semibold text-stone-900 leading-none dark:text-white">
            {activePet ? (
              <button
                type="button"
                onClick={() => {
                  setPetDetailsError(null)
                  setPetPhotoError(null)
                  setIsPetDetailsOpen(true)
                }}
                title={t("petDetails.heading")}
                className="inline-flex items-center gap-1.5 transition hover:text-orange-600 dark:hover:text-orange-400"
              >
                {activePet.name}
                <PencilIcon className="h-4 w-4 shrink-0 text-stone-300 dark:text-stone-500" />
              </button>
            ) : (
              "Pet Ponderings"
            )}
          </h1>
          {(activePet?.breed || activePet?.age != null) && (
            <p className="text-stone-400 text-xs font-semibold mt-1 dark:text-stone-400">
              {[activePet?.breed, activePet?.age != null ? t("app.ageYears", { age: activePet.age }) : null]
                .filter(Boolean)
                .join(" • ")}
            </p>
          )}
          {activePet?.notes && (
            <p className="text-stone-400 text-xs mt-1 max-w-sm dark:text-stone-400">{activePet.notes}</p>
          )}
          <p className="text-stone-400 text-[10px] uppercase tracking-[0.2em] font-bold mt-3 dark:text-stone-300">
            {session.user.nickname || session.user.email}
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
              <button
                type="button"
                onClick={() => setFilterOpen((open) => !open)}
                aria-expanded={filterOpen}
                className="flex w-full items-center justify-between gap-2 px-2 text-left"
              >
                <h3 className="flex items-center gap-1.5 text-[10px] font-semibold text-stone-400 uppercase tracking-[0.15em] dark:text-stone-400">
                  {t("app.filterHeading")}
                </h3>
                <span
                  aria-hidden="true"
                  className={`text-stone-400 transition-transform dark:text-stone-400 ${filterOpen ? 'rotate-180' : ''}`}
                >
                  ▾
                </span>
              </button>
              {filterOpen && (
                <p className="px-2 text-xs text-stone-400 dark:text-stone-500">{t("app.filterDescription")}</p>
              )}
              <div
                className={`rounded-[1.75rem] border border-stone-200/80 bg-surface p-2 shadow-sm dark:border-stone-700 dark:bg-stone-900 ${
                  filterOpen ? '' : 'hidden'
                }`}
              >
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {filterOptions.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => {
                        setFilter(f.id as any)
                        setFilterOpen(false)
                      }}
                      title={f.label}
                      aria-pressed={filter === f.id}
                      className={`flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-[10px] sm:text-[11px] font-extrabold tracking-wide transition-all ${
                        filter === f.id
                          ? 'bg-stone-800 text-white shadow-md shadow-stone-200 dark:bg-orange-600 dark:shadow-orange-900/30'
                          : 'bg-stone-50 text-stone-500 hover:bg-stone-100 hover:text-stone-700 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700 dark:hover:text-white'
                      }`}
                    >
                      <Glyph icon={f.icon} className="h-4 w-4 shrink-0" />
                      <span className="leading-tight text-center">{f.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              {filter !== 'all' && (
                <div className="flex items-center justify-between gap-2 rounded-2xl bg-orange-50 px-4 py-2 text-xs font-bold text-orange-700 dark:bg-orange-900/20 dark:text-orange-300">
                  <span>{t("app.filterActive", { label: activeFilterLabel })}</span>
                  <button
                    onClick={() => setFilter('all')}
                    className="rounded-full bg-surface/70 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-orange-700 transition-all hover:bg-surface dark:bg-stone-900/40 dark:text-orange-300 dark:hover:bg-stone-900/70"
                  >
                    {t("app.filterClear")}
                  </button>
                </div>
              )}
            </section>

            {/* MERKINNÄT LISTA */}
            <section className="no-print space-y-4">
              <div className="flex justify-between items-end px-2">
                <h3 className="text-[10px] font-semibold text-stone-400 uppercase tracking-[0.15em] dark:text-stone-400">
                  {showAll ? t("app.allEntries") : t("app.latestEntry")}
                </h3>
                {filteredEntries.length > 1 && (
                  <button
                    onClick={() => setShowAll(!showAll)}
                    className="text-xs font-bold text-orange-600 hover:text-orange-700 transition-colors dark:text-orange-400 dark:hover:text-orange-300"
                  >
                    {showAll ? t("app.showLatest") : t("app.archive", { count: filteredEntries.length })}
                  </button>
                )}
              </div>

              <div className="transition-all duration-500">
                <EntryList
                  entries={displayedEntries}
                  editingId={editingId}
                  onEdit={setEditingId}
                  onDelete={requestDeleteEntry}
                  onUpdate={updateEntry}
                  petId={activePetId || undefined}
                  petSpecies={activePet?.species}
                  recentFoods={recentFoods}
                  onRemoveRecentFood={hideRecentFood}
                />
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
      <nav
        aria-label={t("app.bottomNavAria")}
        className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-stone-200 bg-surface px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden dark:border-stone-700 dark:bg-stone-900"
      >
        <div className="mx-auto grid max-w-[760px] grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setActiveView("diary")}
            className={`rounded-2xl px-4 py-3 text-[11px] font-extrabold uppercase tracking-wider transition ${
              activeView === "diary"
                ? "bg-stone-800 text-white dark:bg-orange-600"
                : "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300"
            }`}
          >
            {t("app.navDiary")}
          </button>
          <button
            type="button"
            onClick={() => (activePetId ? setIsEntryFormOpen(true) : setIsPetManagerOpen(true))}
            disabled={Boolean(editingId)}
            className="rounded-2xl bg-orange-600 px-4 py-3 text-[11px] font-extrabold uppercase tracking-wider text-white transition hover:bg-orange-700 active:scale-95 disabled:cursor-not-allowed disabled:bg-stone-400"
          >
            {editingId ? t("app.editingInProgress") : activePetId ? t("app.addEntry") : t("common.createPet")}
          </button>
          <button
            type="button"
            onClick={() => setActiveView("food-guide")}
            className={`rounded-2xl px-4 py-3 text-[11px] font-extrabold uppercase tracking-wider transition ${
              activeView === "food-guide"
                ? "bg-orange-600 text-white"
                : "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300"
            }`}
          >
            {t("app.navFoodGuide")}
          </button>
        </div>
      </nav>
      {activeView === "diary" && (
        <button
          type="button"
          onClick={() => (activePetId ? setIsEntryFormOpen(true) : setIsPetManagerOpen(true))}
          disabled={Boolean(editingId)}
          className="no-print fixed bottom-6 left-1/2 z-30 hidden -translate-x-1/2 rounded-full bg-orange-600 px-7 py-3 text-sm font-extrabold uppercase tracking-wider text-white shadow-2xl shadow-orange-300/40 transition hover:bg-orange-700 active:scale-95 disabled:cursor-not-allowed disabled:bg-stone-400 disabled:shadow-none lg:block"
        >
          {editingId ? t("app.editingInProgress") : activePetId ? t("app.addEntry") : t("common.createPet")}
        </button>
      )}
      {isPetManagerOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-stone-950/55 sm:p-6 sm:pt-20"
          onClick={() => setIsPetManagerOpen(false)}
          role="presentation"
        >
          <section
            className="relative min-h-dvh w-full sm:min-h-0 sm:max-w-2xl"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={t("app.petManagerAriaLabel")}
          >
            <button
              type="button"
              onClick={() => setIsPetManagerOpen(false)}
              aria-label={t("common.close")}
              className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-surface text-lg font-extrabold text-stone-600 shadow-md transition hover:bg-stone-100 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
            >
              ×
            </button>
            <PetManager
              pets={pets}
              activePetId={activePetId}
              isLoading={isPetsLoading}
              isCreating={isCreatingPet}
              deletingPetId={deletingPetId}
              error={petError}
              notice={petNotice}
              onSelectPet={selectPet}
              onCreatePet={createPetAndClose}
              onDeletePet={requestDeletePet}
            />
          </section>
        </div>
      )}
      {isPetDetailsOpen && activePet && (
        <PetDetailsModal
          pet={activePet}
          isSaving={isSavingPetDetails}
          error={petDetailsError}
          onSave={handleUpdatePet}
          isPhotoBusy={isPetPhotoBusy}
          photoError={petPhotoError}
          onUploadPhoto={handleUploadPetPhoto}
          onRemovePhoto={handleRemovePetPhoto}
          onClose={() => setIsPetDetailsOpen(false)}
        />
      )}
      {isReportOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-stone-950/55 sm:p-6 sm:pt-20"
          onClick={() => setIsReportOpen(false)}
          role="presentation"
        >
          <div
            className="relative min-h-dvh w-full sm:min-h-0 sm:max-w-2xl"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={t("app.reportHeading")}
          >
            <button
              type="button"
              onClick={() => setIsReportOpen(false)}
              aria-label={t("common.close")}
              className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 text-lg font-extrabold text-stone-600 transition hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
            >
              ×
            </button>
      <section className="no-print min-h-dvh bg-surface p-5 pt-16 sm:min-h-0 sm:p-6 dark:bg-stone-900">
        <div className="flex flex-col gap-4">
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-[0.15em] text-stone-600 dark:text-stone-300">{t("app.reportHeading")}</h3>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {t("app.reportIntro")}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-stone-500 dark:text-stone-400">
              {t("app.reportFrom")}
              <input
                type="date"
                value={reportFrom}
                onChange={(event) => setReportFrom(event.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-700 outline-none ring-orange-500 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
              />
            </label>
            <label className="text-xs font-semibold text-stone-500 dark:text-stone-400">
              {t("app.reportTo")}
              <input
                type="date"
                value={reportTo}
                onChange={(event) => setReportTo(event.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-700 outline-none ring-orange-500 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => { openReportPreview(false) }}
              className="rounded-xl bg-stone-100 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-stone-700 transition hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-100 dark:hover:bg-stone-700"
            >
              {t("app.openPreview")}
            </button>
            <button
              onClick={() => { setIsReportOpen(false); printReport() }}
              className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-orange-300"
              disabled={reportEntries.length === 0}
            >
              {t("app.printReport")}
            </button>
          </div>
        </div>
      </section>
          </div>
        </div>
      )}
      {isSettingsOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-stone-950/55 sm:p-6 sm:pt-20"
          onClick={() => setIsSettingsOpen(false)}
          role="presentation"
        >
          <section
            className="relative min-h-dvh w-full sm:min-h-0 sm:max-w-2xl"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={t("app.settingsAriaLabel")}
          >
            <button
              type="button"
              onClick={() => setIsSettingsOpen(false)}
              aria-label={t("common.close")}
              className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-surface text-lg font-extrabold text-stone-600 shadow-md transition hover:bg-stone-100 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
            >
              ×
            </button>
            <Settings
              nickname={session.user.nickname}
              theme={theme}
              onThemeChange={setTheme}
              onSave={handleSaveSettings}
              onLogout={handleLogout}
              onDeleteAccount={handleDeleteAccount}
            />
          </section>
        </div>
      )}
      {isEntryFormOpen && !editingId && activePetId && (
        <div
          className="no-print fixed inset-0 z-40 flex items-end justify-center overflow-y-auto bg-stone-950/55 sm:p-4 lg:items-center lg:p-6"
          onClick={() => setIsEntryFormOpen(false)}
        >
          <section
            className="min-h-dvh w-full max-h-dvh overflow-y-auto bg-surface p-5 sm:min-h-0 sm:max-h-[92dvh] sm:max-w-3xl sm:p-8 dark:bg-stone-900"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3 sm:mb-6">
              <h2 className="text-xl font-semibold tracking-tight text-stone-800 dark:text-stone-100">
                {t("app.entryDialogTitle")}
              </h2>
              <button
                type="button"
                onClick={() => setIsEntryFormOpen(false)}
                aria-label={t("common.close")}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 text-lg font-extrabold text-stone-600 transition hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
              >
                ×
              </button>
            </div>
            <EntryForm onAdd={addEntry} onUpdate={updateEntry} petId={activePetId} petSpecies={activePet?.species} recentFoods={recentFoods} onRemoveRecentFood={hideRecentFood} />
          </section>
        </div>
      )}
      {pendingDeletePetId && (
        <ConfirmDialog
          title={t("app.confirmDeletePetTitle", {
            name: pets.find((pet) => pet.id === pendingDeletePetId)?.name ?? ""
          })}
          message={t("app.confirmDeletePet", {
            name: pets.find((pet) => pet.id === pendingDeletePetId)?.name ?? ""
          })}
          confirmLabel={t("common.delete")}
          cancelLabel={t("common.cancel")}
          onConfirm={() => void confirmDeletePet()}
          onCancel={() => setPendingDeletePetId(null)}
        />
      )}
      {pendingDeleteEntryId && (
        <ConfirmDialog
          title={t("app.confirmDeleteEntryTitle")}
          message={t("app.confirmDeleteEntry")}
          confirmLabel={t("common.delete")}
          cancelLabel={t("common.cancel")}
          onConfirm={() => void confirmDeleteEntry()}
          onCancel={() => setPendingDeleteEntryId(null)}
        />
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