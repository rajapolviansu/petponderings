import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import App from "./App"
import { authApi, entriesApi, foodGuideApi, petsApi, setUnauthorizedHandler } from "./apiClient"
import * as realtimeClientMock from "./realtimeClient"
import { mockPet } from "./test/createApiClientMock"
import { resetOfflineDbForTests } from "./offline/db"
import { cachePets } from "./offline/cache"
import * as offlineCacheModule from "./offline/cache"
import { setLanguage } from "./i18n/language"
import { setTimeFormat } from "./i18n/timeFormat"
import type { DiaryEntry } from "./types"

const emitRealtimeChange = (realtimeClientMock as unknown as {
  __emitChange: (message: { table: string; petId: string }) => void
}).__emitChange

const baseEntry: DiaryEntry = {
  id: "entry-base",
  pet_id: mockPet.id,
  date: "2026-01-02",
  food: "Sirkkoja",
  water: 0,
  weight: 0,
  length: 0,
  mood: "Aktiivinen",
  notes: "",
  isShedding: false,
  hasPooped: false,
  calciumGiven: false,
  vitaminGiven: false,
  calciumD3Given: false,
  is_brumating: false,
  medicationGiven: false
}

// `mockClear()` in the global afterEach wipes call history but not custom
// `mockResolvedValue` overrides, so capture the defaults here (before any test
// replaces them) and restore them after tests that override them.
const defaultPetsList = vi.mocked(petsApi.list).getMockImplementation()
const defaultEntriesList = vi.mocked(entriesApi.list).getMockImplementation()

function setNavigatorOnline(value: boolean) {
  Object.defineProperty(window.navigator, "onLine", { configurable: true, value })
  window.dispatchEvent(new Event(value ? "online" : "offline"))
}

async function renderAuthenticatedApp() {
  const user = userEvent.setup()
  render(<App />)

  await waitFor(() => {
    expect(screen.getByRole("heading", { level: 1, name: mockPet.name })).toBeInTheDocument()
  })

  return { user }
}

function getEntryFormOverlay() {
  const heading = screen.getByRole("heading", { name: /mitä lemmikille kuuluu/i })
  const section = heading.closest("section")
  expect(section).not.toBeNull()
  return section!.parentElement as HTMLElement
}

describe("App entry form modal", () => {
  beforeEach(() => {
    window.localStorage.setItem("pp-theme", "light")
  })

  it("opens from the diary navigation and shows the entry form", async () => {
    const { user } = await renderAuthenticatedApp()

    const nav = screen.getByRole("navigation", { name: /pikavalinnat|quick actions/i })
    await user.click(within(nav).getByRole("button", { name: /tee merkintä/i }))

    expect(screen.getByRole("heading", { name: /mitä lemmikille kuuluu/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /tallenna päivä/i })).toBeInTheDocument()
  })

  it("uses bottom alignment on mobile and centers on large screens", async () => {
    const { user } = await renderAuthenticatedApp()

    const nav = screen.getByRole("navigation", { name: /pikavalinnat|quick actions/i })
    await user.click(within(nav).getByRole("button", { name: /tee merkintä/i }))

    const overlay = getEntryFormOverlay()
    expect(overlay.className).toContain("items-end")
    expect(overlay.className).toContain("lg:items-center")
    expect(overlay.className).toContain("overflow-y-auto")
  })

  it("closes when Sulje is clicked or the backdrop is clicked", async () => {
    const { user } = await renderAuthenticatedApp()

    const nav = screen.getByRole("navigation", { name: /pikavalinnat|quick actions/i })
    await user.click(within(nav).getByRole("button", { name: /tee merkintä/i }))

    await user.click(screen.getByRole("button", { name: /^sulje$/i }))
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: /mitä lemmikille kuuluu/i })).not.toBeInTheDocument()
    })

    await user.click(within(nav).getByRole("button", { name: /tee merkintä/i }))
    const overlay = getEntryFormOverlay()
    await user.click(overlay)
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: /mitä lemmikille kuuluu/i })).not.toBeInTheDocument()
    })
  })

  it("loads the food guide for the active pet on desktop", async () => {
    // jsdom has no matchMedia; pretend the viewport is wide enough for the side column.
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: true,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    await renderAuthenticatedApp()

    await waitFor(() => {
      expect(foodGuideApi.get).toHaveBeenCalledWith(mockPet.id)
    })
    vi.unstubAllGlobals()
  })

  it("does not fetch the food guide on mobile until its view is opened", async () => {
    await renderAuthenticatedApp()
    expect(foodGuideApi.get).not.toHaveBeenCalled()
  })
})

describe("App expired session", () => {
  beforeEach(() => {
    window.localStorage.setItem("pp-theme", "light")
  })

  it("returns to the login view when a data call reports the session expired", async () => {
    await renderAuthenticatedApp()

    // apiClient invokes the registered handler as soon as any data call
    // answers with a 401.
    const handlerCalls = vi.mocked(setUnauthorizedHandler).mock.calls
    const handler = handlerCalls[handlerCalls.length - 1]?.[0]
    expect(handler).toBeTypeOf("function")

    act(() => handler!())

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /kirjaudu/i })).toBeInTheDocument()
    })
    expect(screen.queryByRole("heading", { level: 1, name: mockPet.name })).not.toBeInTheDocument()
  })
})

describe("App login language selection", () => {
  beforeEach(() => {
    window.localStorage.setItem("pp-theme", "light")
    vi.mocked(authApi.getSession).mockResolvedValueOnce({ user: null })
  })

  afterEach(() => {
    setLanguage("fi")
  })

  it("keeps the language picked on the login screen after logging in, and syncs it to the account", async () => {
    const user = userEvent.setup()
    render(<App />)

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Switch to English" })).toBeInTheDocument()
    })
    await user.click(screen.getByRole("button", { name: "Switch to English" }))

    // authApi.login resolves the account's stored language ("fi", from mockSession.user) —
    // that must not override the "en" just picked here.
    await user.type(screen.getByPlaceholderText("name@example.com"), "test@example.com")
    await user.type(screen.getByPlaceholderText("••••••••"), "password123")
    await user.click(screen.getByRole("button", { name: /log in/i }))

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /add entry/i })).toBeInTheDocument()
    })
    expect(screen.queryByText(/tee merkintä/i)).not.toBeInTheDocument()

    await waitFor(() => {
      expect(authApi.updateSettings).toHaveBeenCalledWith({ language: "en" })
    })
  })
})

describe("App offline sync", () => {
  beforeEach(async () => {
    window.localStorage.setItem("pp-theme", "light")
    indexedDB.deleteDatabase("pet-ponderings-offline")
    await resetOfflineDbForTests()
  })

  afterEach(() => {
    setNavigatorOnline(true)
  })

  it("queues a new entry while offline instead of calling the API, then syncs it once back online", async () => {
    const { user } = await renderAuthenticatedApp()

    vi.mocked(entriesApi.create).mockClear()
    act(() => setNavigatorOnline(false))

    await waitFor(() => {
      expect(screen.getByText(/offline-tila/i)).toBeInTheDocument()
    })

    const nav = screen.getByRole("navigation", { name: /pikavalinnat|quick actions/i })
    await user.click(within(nav).getByRole("button", { name: /tee merkintä/i }))
    await user.click(screen.getByRole("button", { name: /tallenna päivä/i }))

    await waitFor(() => {
      expect(screen.getByText(/odottaa synkronointia/i)).toBeInTheDocument()
    })

    expect(entriesApi.create).not.toHaveBeenCalled()

    act(() => setNavigatorOnline(true))

    await waitFor(() => {
      expect(screen.queryByText(/odottaa synkronointia/i)).not.toBeInTheDocument()
    })

    expect(entriesApi.create).toHaveBeenCalledWith(mockPet.id, expect.objectContaining({ id: expect.any(String) }))
  })

  it("does not leak another account's offline-cached pets on a shared browser", async () => {
    // Simulates: user "user-999" used this browser, cached their pet offline, then logged out.
    // The signed-in user in this test is mockSession's "user-1" — a different account.
    await cachePets("user-999", [
      {
        id: "pet-999",
        name: "Salainen lemmikki",
        species: "cat",
        created_by: "user-999",
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: "2026-01-01T00:00:00.000Z"
      }
    ])

    setNavigatorOnline(false)
    render(<App />)

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Pet Ponderings")
    })

    expect(screen.queryByText(/Salainen lemmikki/i)).not.toBeInTheDocument()
  })
})

describe("App realtime + outbox interplay", () => {
  beforeEach(() => {
    window.localStorage.setItem("pp-theme", "light")
  })

  afterEach(() => {
    setNavigatorOnline(true)
    if (defaultEntriesList) vi.mocked(entriesApi.list).mockImplementation(defaultEntriesList)
  })

  it("applies only the most recently triggered entries fetch, even if an older one resolves later", async () => {
    await renderAuthenticatedApp()

    const deferred: Array<{ resolve: (entries: DiaryEntry[]) => void }> = []
    vi.mocked(entriesApi.list).mockImplementation(
      () => new Promise((resolve) => { deferred.push({ resolve }) })
    )

    // Reconnecting re-triggers the outbox-flush effect, which calls fetchEntries once flushOutbox
    // settles (the queue is empty here, but the reconciliation fetch still fires) — this is the
    // "older" call.
    act(() => setNavigatorOnline(false))
    await waitFor(() => expect(screen.getByText(/offline-tila/i)).toBeInTheDocument())
    act(() => setNavigatorOnline(true))
    await waitFor(() => expect(deferred).toHaveLength(1))

    // A realtime "entries changed" broadcast for the same pet arrives while that call is still
    // pending — this triggers a second, independent fetchEntries call (the "newer" one).
    act(() => emitRealtimeChange({ table: "entries", petId: mockPet.id }))
    await waitFor(() => expect(deferred).toHaveLength(2))

    const staleEntry: DiaryEntry = { ...baseEntry, id: "entry-stale", food: "Vanha data" }
    const freshEntry: DiaryEntry = { ...baseEntry, id: "entry-fresh", food: "Tuore data" }

    // Resolve the newer call first, then the older one — the opposite of request order.
    act(() => deferred[1].resolve([freshEntry]))
    await screen.findByText("Tuore data")

    act(() => deferred[0].resolve([staleEntry]))
    await waitFor(() => {
      expect(screen.getByText("Tuore data")).toBeInTheDocument()
    })
    expect(screen.queryByText("Vanha data")).not.toBeInTheDocument()
  })

  it("applies only the most recently triggered pets fetch, even if an older one is still caching when a newer one finishes", async () => {
    await renderAuthenticatedApp()

    const secondPet = { ...mockPet, id: "pet-second", name: "Toinen lemmikki" }

    let resolveOlderCache: () => void = () => {}
    let olderCachePromise: Promise<void> = Promise.resolve()
    const cachePetsSpy = vi.spyOn(offlineCacheModule, "cachePets").mockImplementationOnce(() => {
      olderCachePromise = new Promise((resolve) => { resolveOlderCache = () => resolve() })
      return olderCachePromise
    })

    vi.mocked(petsApi.list)
      .mockResolvedValueOnce([mockPet])
      .mockResolvedValueOnce([secondPet])

    try {
      // Reconnecting re-triggers the outbox-flush effect's loadPets call — the "older" one. Its
      // petsApi.list() resolves right away, but its cachePets() write is now stuck mid-flight.
      act(() => setNavigatorOnline(false))
      await waitFor(() => expect(screen.getByText(/offline-tila/i)).toBeInTheDocument())
      act(() => setNavigatorOnline(true))
      await waitFor(() => expect(cachePetsSpy).toHaveBeenCalledTimes(1))

      // A realtime "pets changed" broadcast for the same pet arrives while that call is still
      // stuck in cachePets — this triggers a second, independent loadPets call (the "newer" one),
      // which runs all the way through (including its own cachePets) before the older call's
      // cachePets resolves.
      act(() => emitRealtimeChange({ table: "pets", petId: mockPet.id }))
      await screen.findByRole("heading", { level: 1, name: secondPet.name })

      // Only now does the older call's cachePets resolve, letting it reach the point where it
      // would otherwise reselect the active pet from its now-stale pet list. Awaiting the same
      // promise object App.tsx's own `await cachePets(...)` is suspended on guarantees its
      // continuation (the isLatest recheck and, on a regression, the stale setActivePetId) runs
      // before this awaits resolves too, since App.tsx attached its `.then` first.
      await act(async () => {
        resolveOlderCache()
        await olderCachePromise
      })

      expect(screen.getByRole("heading", { level: 1, name: secondPet.name })).toBeInTheDocument()
      expect(screen.queryByRole("heading", { level: 1, name: mockPet.name })).not.toBeInTheDocument()
    } finally {
      cachePetsSpy.mockRestore()
    }
  })

  it("keeps freshly fetched pets applied even if the local cache write for them fails", async () => {
    const { user } = await renderAuthenticatedApp()

    const renamedPet = { ...mockPet, name: "Uusi nimi" }
    vi.mocked(petsApi.list).mockResolvedValueOnce([renamedPet])
    const cachePetsSpy = vi
      .spyOn(offlineCacheModule, "cachePets")
      .mockRejectedValueOnce(new Error("quota exceeded"))

    try {
      // A realtime "pets changed" broadcast triggers loadPets; the fetch succeeds but the
      // subsequent local cache write fails — that shouldn't roll the UI back to older cached
      // pets or show the "no connection" error, since the server data is right there.
      act(() => emitRealtimeChange({ table: "pets", petId: mockPet.id }))
      await screen.findByRole("heading", { level: 1, name: renamedPet.name })

      await user.click(screen.getByRole("button", { name: /lemmikit/i }))
      expect(screen.queryByText(/ei yhteyttä palvelimeen/i)).not.toBeInTheDocument()
    } finally {
      cachePetsSpy.mockRestore()
    }
  })

  it("keeps freshly fetched entries applied even if the local cache write for them fails", async () => {
    await renderAuthenticatedApp()

    const freshEntry: DiaryEntry = { ...baseEntry, id: "entry-fresh-cache-fail", food: "Uusi ruoka" }
    vi.mocked(entriesApi.list).mockResolvedValueOnce([freshEntry])
    const cacheEntriesSpy = vi
      .spyOn(offlineCacheModule, "cacheEntries")
      .mockRejectedValueOnce(new Error("quota exceeded"))
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {})

    try {
      // Same reasoning as the pets case above, but for fetchEntries/cacheEntries — a cache
      // write failure must not be treated as a fetch failure and roll entries back to whatever
      // was cached before.
      act(() => emitRealtimeChange({ table: "entries", petId: mockPet.id }))
      await screen.findByText("Uusi ruoka")

      expect(consoleErrorSpy).not.toHaveBeenCalled()
    } finally {
      cacheEntriesSpy.mockRestore()
      consoleErrorSpy.mockRestore()
    }
  })
})

describe("App settings", () => {
  beforeEach(() => {
    window.localStorage.setItem("pp-theme", "light")
  })

  afterEach(() => {
    setLanguage("fi")
    setTimeFormat("24h")
  })

  it("saves nickname, language, and time format, and reflects them immediately", async () => {
    const { user } = await renderAuthenticatedApp()

    await user.click(screen.getByRole("button", { name: /^asetukset$/i }))

    await user.type(screen.getByLabelText(/nimimerkki/i), "Liskomestari")
    await user.click(screen.getByRole("button", { name: "EN" }))
    await user.click(screen.getByRole("button", { name: /12 h/i }))
    await user.click(screen.getByRole("button", { name: /^tallenna asetukset$/i }))

    await waitFor(() => {
      expect(authApi.updateSettings).toHaveBeenCalledWith({
        nickname: "Liskomestari",
        language: "en",
        timeFormat: "12h"
      })
    })

    // The saved preferences take effect immediately, across the whole app.
    await user.click(screen.getByRole("button", { name: /^close$/i }))
    expect(screen.getByRole("button", { name: "SETTINGS" })).toBeInTheDocument()
    expect(screen.getByText("Liskomestari")).toBeInTheDocument()
  })

  it("deletes the account after password entry and confirmation, then returns to login", async () => {
    const { user } = await renderAuthenticatedApp()

    await user.click(screen.getByRole("button", { name: /^asetukset$/i }))
    await user.click(screen.getByRole("button", { name: /^poista tilini$/i }))

    // The delete button stays disabled until a password is entered.
    expect(screen.getByRole("button", { name: /^poista tilini$/i })).toBeDisabled()
    await user.type(screen.getByLabelText(/vahvista salasanallasi/i), "supersecret123")
    await user.click(screen.getByRole("button", { name: /^poista tilini$/i }))

    // Nothing is deleted until the confirmation dialog is accepted.
    expect(authApi.deleteAccount).not.toHaveBeenCalled()
    const dialog = screen.getByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: /^poista pysyvästi$/i }))

    await waitFor(() => {
      expect(authApi.deleteAccount).toHaveBeenCalledWith("supersecret123")
    })
    await waitFor(() => {
      expect(screen.queryByRole("heading", { level: 1, name: mockPet.name })).not.toBeInTheDocument()
    })
    expect(screen.queryByRole("dialog", { name: /^asetukset$/i })).not.toBeInTheDocument()
  })

  it("keeps the user signed in and shows the error when account deletion fails", async () => {
    vi.mocked(authApi.deleteAccount).mockRejectedValueOnce(new Error("Incorrect password"))
    const { user } = await renderAuthenticatedApp()

    await user.click(screen.getByRole("button", { name: /^asetukset$/i }))
    await user.click(screen.getByRole("button", { name: /^poista tilini$/i }))
    await user.type(screen.getByLabelText(/vahvista salasanallasi/i), "wrong-password")
    await user.click(screen.getByRole("button", { name: /^poista tilini$/i }))
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: /^poista pysyvästi$/i }))

    expect(await screen.findByText("Incorrect password")).toBeInTheDocument()
    expect(screen.getByRole("dialog", { name: /^asetukset$/i })).toBeInTheDocument()
  })

  it("does not delete anything when the confirmation is cancelled", async () => {
    const { user } = await renderAuthenticatedApp()

    await user.click(screen.getByRole("button", { name: /^asetukset$/i }))
    await user.click(screen.getByRole("button", { name: /^poista tilini$/i }))
    await user.type(screen.getByLabelText(/vahvista salasanallasi/i), "supersecret123")
    await user.click(screen.getByRole("button", { name: /^poista tilini$/i }))
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: /^peruuta$/i }))

    expect(authApi.deleteAccount).not.toHaveBeenCalled()
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })
})

describe("App header nav", () => {
  beforeEach(() => {
    window.localStorage.setItem("pp-theme", "light")
  })

  it("exposes both the header nav and the mobile quick-actions nav by accessible name", async () => {
    await renderAuthenticatedApp()

    expect(screen.getByRole("navigation", { name: /valikko/i })).toBeInTheDocument()
    expect(screen.getByRole("navigation", { name: /pikavalinnat/i })).toBeInTheDocument()
  })

  it("updates the theme button's accessible name when the theme changes", async () => {
    const { user } = await renderAuthenticatedApp()

    const themeButton = screen.getByRole("button", { name: /vaihda tummaan teemaan/i })
    await user.click(themeButton)

    expect(screen.getByRole("button", { name: /vaihda vaaleaan teemaan/i })).toBeInTheDocument()
  })
})

describe("App theme picker", () => {
  it("applies the halloween theme from settings", async () => {
    const { user } = await renderAuthenticatedApp()

    await user.click(screen.getByRole("button", { name: /asetukset/i }))
    await user.click(screen.getByRole("button", { name: /halloween/i }))

    expect(document.documentElement).toHaveClass("theme-halloween")
    expect(document.documentElement).toHaveClass("dark")
    expect(window.localStorage.getItem("pp-theme")).toBe("halloween")
  })
})

describe("App species care flag filter", () => {
  beforeEach(() => {
    window.localStorage.setItem("pp-theme", "light")
  })

  afterEach(() => {
    if (defaultPetsList) vi.mocked(petsApi.list).mockImplementation(defaultPetsList)
    if (defaultEntriesList) vi.mocked(entriesApi.list).mockImplementation(defaultEntriesList)
  })

  it("filters entries down to the ones with a given species-specific care flag set", async () => {
    const dogPet = { ...mockPet, id: "pet-dog", name: "Rekku", species: "dog" as const }
    const vaccinatedEntry: DiaryEntry = {
      id: "entry-a",
      pet_id: dogPet.id,
      date: "2026-01-02",
      food: "Poroa",
      water: 0,
      weight: 0,
      length: 0,
      mood: "Aktiivinen",
      notes: "",
      isShedding: false,
      hasPooped: false,
      calciumGiven: false,
      vitaminGiven: false,
      calciumD3Given: false,
      is_brumating: false,
      medicationGiven: false,
      care_flags: { vaccinated: true }
    }
    const unflaggedEntry: DiaryEntry = {
      ...vaccinatedEntry,
      id: "entry-b",
      date: "2026-01-01",
      food: "Kanaa",
      care_flags: {}
    }

    vi.mocked(petsApi.list).mockResolvedValue([dogPet])
    vi.mocked(entriesApi.list).mockResolvedValue([vaccinatedEntry, unflaggedEntry])

    const user = userEvent.setup()
    render(<App />)

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: dogPet.name })).toBeInTheDocument()
    })

    expect(await screen.findByText("Poroa")).toBeInTheDocument()
    expect(screen.getByText("Kanaa")).toBeInTheDocument()

    // The entry filter is collapsed by default — open it to reach the care flag chips.
    await user.click(screen.getByRole("button", { name: /suodata merkintöjä/i }))
    await user.click(screen.getByRole("button", { name: /rokote/i }))

    expect(screen.getByText("Poroa")).toBeInTheDocument()
    expect(screen.queryByText("Kanaa")).not.toBeInTheDocument()
  })
})

describe("App delete confirmation dialog", () => {
  beforeEach(() => {
    window.localStorage.setItem("pp-theme", "light")
  })

  afterEach(() => {
    if (defaultPetsList) vi.mocked(petsApi.list).mockImplementation(defaultPetsList)
    if (defaultEntriesList) vi.mocked(entriesApi.list).mockImplementation(defaultEntriesList)
  })

  async function openPetManager(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole("button", { name: /lemmikit/i }))
  }

  it("does not delete the pet when the confirmation dialog is cancelled", async () => {
    const { user } = await renderAuthenticatedApp()
    await openPetManager(user)

    await user.click(screen.getByRole("button", { name: `Poista ${mockPet.name}` }))
    const dialog = await screen.findByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: /^peruuta$/i }))

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    })
    expect(petsApi.remove).not.toHaveBeenCalled()
    expect(within(screen.getByRole("dialog")).getByText(mockPet.name)).toBeInTheDocument()
  })

  it("deletes the pet exactly once when the confirmation dialog is confirmed", async () => {
    const { user } = await renderAuthenticatedApp()
    await openPetManager(user)

    await user.click(screen.getByRole("button", { name: `Poista ${mockPet.name}` }))
    const dialog = await screen.findByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: /^poista$/i }))

    await waitFor(() => {
      expect(petsApi.remove).toHaveBeenCalledTimes(1)
    })
    expect(petsApi.remove).toHaveBeenCalledWith(mockPet.id)
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })

  it("shows an error and leaves the dialog closed if deleting the pet fails", async () => {
    vi.mocked(petsApi.remove).mockRejectedValueOnce(new Error("Poisto epäonnistui palvelimella"))
    const { user } = await renderAuthenticatedApp()
    await openPetManager(user)

    await user.click(screen.getByRole("button", { name: `Poista ${mockPet.name}` }))
    const dialog = await screen.findByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: /^poista$/i }))

    expect(await screen.findByText("Poisto epäonnistui palvelimella")).toBeInTheDocument()
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })

  it("does not delete the entry when the confirmation dialog is cancelled", async () => {
    vi.mocked(entriesApi.list).mockResolvedValue([baseEntry])
    const { user } = await renderAuthenticatedApp()

    await screen.findByText(baseEntry.food)
    await user.click(screen.getByRole("button", { name: "×" }))
    const dialog = await screen.findByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: /^peruuta$/i }))

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    })
    expect(entriesApi.remove).not.toHaveBeenCalled()
    expect(screen.getByText(baseEntry.food)).toBeInTheDocument()
  })

  it("deletes the entry exactly once when the confirmation dialog is confirmed", async () => {
    vi.mocked(entriesApi.list).mockResolvedValue([baseEntry])
    const { user } = await renderAuthenticatedApp()

    await screen.findByText(baseEntry.food)
    await user.click(screen.getByRole("button", { name: "×" }))
    const dialog = await screen.findByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: /^poista$/i }))

    await waitFor(() => {
      expect(entriesApi.remove).toHaveBeenCalledTimes(1)
    })
    expect(entriesApi.remove).toHaveBeenCalledWith(mockPet.id, baseEntry.id)
    await waitFor(() => {
      expect(screen.queryByText(baseEntry.food)).not.toBeInTheDocument()
    })
  })
})

describe("App pet details modal", () => {
  afterEach(() => {
    if (defaultPetsList) vi.mocked(petsApi.list).mockImplementation(defaultPetsList)
  })

  it("opens the pet details modal with the pet's current values when its name is clicked", async () => {
    const { user } = await renderAuthenticatedApp()

    await user.click(screen.getByRole("button", { name: mockPet.name }))

    const dialog = await screen.findByRole("dialog", { name: "Lemmikin tiedot" })
    expect(within(dialog).getByText(mockPet.name)).toBeInTheDocument()
    expect(within(dialog).getByLabelText(/^laji$/i)).toHaveValue(mockPet.species)
    expect(within(dialog).getByLabelText(/rotu\/laji/i)).toHaveValue("")
    expect(within(dialog).getByLabelText(/lisäinfo/i)).toHaveValue("")
  })

  it("saves updated breed, age and extra info, then shows them under the pet name", async () => {
    const { user } = await renderAuthenticatedApp()

    const updatedPet = { ...mockPet, breed: "Parta-agama", age: 3, notes: "Pitää lämpimästä" }
    vi.mocked(petsApi.list).mockResolvedValueOnce([updatedPet])

    await user.click(screen.getByRole("button", { name: mockPet.name }))
    const dialog = await screen.findByRole("dialog", { name: "Lemmikin tiedot" })

    await user.type(within(dialog).getByLabelText(/rotu\/laji/i), "Parta-agama")
    await user.type(within(dialog).getByLabelText(/ikä vuosina/i), "3")
    await user.type(within(dialog).getByLabelText(/lisäinfo/i), "Pitää lämpimästä")
    await user.click(within(dialog).getByRole("button", { name: /tallenna/i }))

    await waitFor(() => {
      expect(petsApi.update).toHaveBeenCalledWith(mockPet.id, {
        species: mockPet.species,
        breed: "Parta-agama",
        age: 3,
        notes: "Pitää lämpimästä"
      })
    })

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Lemmikin tiedot" })).not.toBeInTheDocument()
    })
    expect(screen.getByText("Parta-agama • 3 v.")).toBeInTheDocument()
    expect(screen.getByText("Pitää lämpimästä")).toBeInTheDocument()
  })

  it("uploads a new profile photo and shows it in the header and the details modal", async () => {
    const { user } = await renderAuthenticatedApp()

    const photoUrl = "http://localhost:3001/storage/image?path=pet-photo.png"
    vi.mocked(petsApi.list).mockResolvedValueOnce([{ ...mockPet, photo_url: photoUrl }])

    await user.click(screen.getByRole("button", { name: mockPet.name }))
    const dialog = await screen.findByRole("dialog", { name: "Lemmikin tiedot" })
    expect(within(dialog).queryByRole("img")).not.toBeInTheDocument()

    const file = new File(["png-bytes"], "lemmikki.png", { type: "image/png" })
    await user.upload(within(dialog).getByTestId("pet-photo-input"), file)

    await waitFor(() => expect(petsApi.uploadPhoto).toHaveBeenCalledWith(mockPet.id, file))

    const altText = `${mockPet.name} – profiilikuva`
    await waitFor(() => expect(screen.getAllByAltText(altText)).toHaveLength(2))
    for (const image of screen.getAllByAltText(altText)) {
      expect(image).toHaveAttribute("src", photoUrl)
    }
    expect(within(dialog).getByRole("button", { name: /vaihda kuva/i })).toBeInTheDocument()
  })

  it("rejects a non-image file without calling the API", async () => {
    const { user } = await renderAuthenticatedApp()

    await user.click(screen.getByRole("button", { name: mockPet.name }))
    const dialog = await screen.findByRole("dialog", { name: "Lemmikin tiedot" })

    const file = new File(["hello"], "notes.txt", { type: "text/plain" })
    // fireEvent bypasses the input's accept filter, as a drag-and-drop or an "all files" picker would
    fireEvent.change(within(dialog).getByTestId("pet-photo-input"), { target: { files: [file] } })

    expect(await within(dialog).findByText(/valitse kuvatiedosto/i)).toBeInTheDocument()
    expect(petsApi.uploadPhoto).not.toHaveBeenCalled()
  })

  it("shows an error when the photo upload fails and keeps the previous avatar", async () => {
    vi.mocked(petsApi.uploadPhoto).mockRejectedValueOnce(new Error("Unsupported image type"))
    const { user } = await renderAuthenticatedApp()

    await user.click(screen.getByRole("button", { name: mockPet.name }))
    const dialog = await screen.findByRole("dialog", { name: "Lemmikin tiedot" })

    await user.upload(
      within(dialog).getByTestId("pet-photo-input"),
      new File(["png-bytes"], "lemmikki.png", { type: "image/png" })
    )

    expect(await within(dialog).findByText("Unsupported image type")).toBeInTheDocument()
    expect(screen.queryByAltText(`${mockPet.name} – profiilikuva`)).not.toBeInTheDocument()
  })

  it("removes the profile photo", async () => {
    const photoUrl = "http://localhost:3001/storage/image?path=pet-photo.png"
    vi.mocked(petsApi.list).mockResolvedValueOnce([{ ...mockPet, photo_url: photoUrl }])
    const { user } = await renderAuthenticatedApp()
    expect(screen.getByAltText(`${mockPet.name} – profiilikuva`)).toBeInTheDocument()

    vi.mocked(petsApi.list).mockResolvedValueOnce([{ ...mockPet, photo_url: null }])
    await user.click(screen.getByRole("button", { name: mockPet.name }))
    const dialog = await screen.findByRole("dialog", { name: "Lemmikin tiedot" })
    await user.click(within(dialog).getByRole("button", { name: /poista kuva/i }))

    await waitFor(() => expect(petsApi.removePhoto).toHaveBeenCalledWith(mockPet.id))
    await waitFor(() => expect(screen.queryByAltText(`${mockPet.name} – profiilikuva`)).not.toBeInTheDocument())
  })

  it("clears an existing breed, age and extra info when the fields are emptied and saved", async () => {
    const petWithDetails = { ...mockPet, breed: "Parta-agama", age: 3, notes: "Pitää lämpimästä" }
    vi.mocked(petsApi.list).mockResolvedValueOnce([petWithDetails])
    const { user } = await renderAuthenticatedApp()
    await screen.findByText("Parta-agama • 3 v.")

    const clearedPet = { ...mockPet, breed: null, age: null, notes: null }
    vi.mocked(petsApi.list).mockResolvedValueOnce([clearedPet])

    await user.click(screen.getByRole("button", { name: mockPet.name }))
    const dialog = await screen.findByRole("dialog", { name: "Lemmikin tiedot" })

    await user.clear(within(dialog).getByLabelText(/rotu\/laji/i))
    await user.clear(within(dialog).getByLabelText(/ikä vuosina/i))
    await user.clear(within(dialog).getByLabelText(/lisäinfo/i))
    await user.click(within(dialog).getByRole("button", { name: /tallenna/i }))

    await waitFor(() => {
      expect(petsApi.update).toHaveBeenCalledWith(mockPet.id, {
        species: mockPet.species,
        breed: "",
        age: null,
        notes: ""
      })
    })

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Lemmikin tiedot" })).not.toBeInTheDocument()
    })
    expect(screen.queryByText("Parta-agama • 3 v.")).not.toBeInTheDocument()
    expect(screen.queryByText("Pitää lämpimästä")).not.toBeInTheDocument()
  })

  it("shows an error and keeps the modal open if saving fails", async () => {
    vi.mocked(petsApi.update).mockRejectedValueOnce(new Error("Tallennus epäonnistui palvelimella"))
    const { user } = await renderAuthenticatedApp()

    await user.click(screen.getByRole("button", { name: mockPet.name }))
    const dialog = await screen.findByRole("dialog", { name: "Lemmikin tiedot" })
    await user.click(within(dialog).getByRole("button", { name: /tallenna/i }))

    expect(await within(dialog).findByText("Tallennus epäonnistui palvelimella")).toBeInTheDocument()
    expect(screen.getByRole("dialog", { name: "Lemmikin tiedot" })).toBeInTheDocument()
  })
})

describe("App mobile view persistence", () => {
  afterEach(() => {
    window.history.replaceState({}, "", "/")
  })

  it("stays on the food guide tab across a reload instead of resetting to diary", async () => {
    const { user } = await renderAuthenticatedApp()

    await user.click(screen.getByRole("button", { name: "Ruokaopas" }))
    expect(window.location.search).toContain("view=food-guide")

    // Simulate a page reload: tear down the app and mount a fresh instance,
    // which is exactly what a real reload does to React state.
    cleanup()
    render(<App />)

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: mockPet.name })).toBeInTheDocument()
    })

    expect(screen.getByRole("button", { name: "Ruokaopas" })).toHaveClass("bg-orange-600")
    expect(screen.getByRole("button", { name: "Päiväkirja" })).not.toHaveClass("bg-stone-800")
  })
})

describe("App active pet persistence", () => {
  beforeEach(() => {
    window.localStorage.setItem("pp-theme", "light")
  })

  afterEach(() => {
    if (defaultPetsList) vi.mocked(petsApi.list).mockImplementation(defaultPetsList)
    if (defaultEntriesList) vi.mocked(entriesApi.list).mockImplementation(defaultEntriesList)
  })

  it("stays on the manually selected pet across a reload instead of resetting to the first-created pet", async () => {
    const catPet = { ...mockPet, id: "pet-cat", name: "Kissa", species: "cat" as const }
    vi.mocked(petsApi.list).mockResolvedValue([mockPet, catPet])

    const { user } = await renderAuthenticatedApp()

    await user.click(screen.getByRole("button", { name: /lemmikit/i }))
    await user.click(
      screen.getByRole("button", {
        name: (accessibleName) => accessibleName.includes(catPet.name) && !accessibleName.includes("Poista")
      })
    )

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: catPet.name })).toBeInTheDocument()
    })

    // Simulate a page reload (e.g. a pull-to-refresh gesture): tear down the
    // app and mount a fresh instance, exactly what a real reload does to
    // React state. The outbox-flush-on-reconnect effect must not stomp on
    // the remembered pet with the server's first-listed one (the lizard).
    cleanup()
    render(<App />)

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: catPet.name })).toBeInTheDocument()
    })
    expect(screen.queryByRole("heading", { level: 1, name: mockPet.name })).not.toBeInTheDocument()
  })
})
