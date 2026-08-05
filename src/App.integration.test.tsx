import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import App from "./App"
import { entriesApi, foodGuideApi, petsApi, setUnauthorizedHandler } from "./apiClient"
import { mockPet } from "./test/createSupabaseMock"
import { resetOfflineDbForTests } from "./offline/db"
import { cachePets } from "./offline/cache"
import type { DiaryEntry } from "./types"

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

    const nav = screen.getByRole("navigation")
    await user.click(within(nav).getByRole("button", { name: /tee merkintä/i }))

    expect(screen.getByRole("heading", { name: /mitä lemmikille kuuluu/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /tallenna päivä/i })).toBeInTheDocument()
  })

  it("uses bottom alignment on mobile and centers on large screens", async () => {
    const { user } = await renderAuthenticatedApp()

    const nav = screen.getByRole("navigation")
    await user.click(within(nav).getByRole("button", { name: /tee merkintä/i }))

    const overlay = getEntryFormOverlay()
    expect(overlay.className).toContain("items-end")
    expect(overlay.className).toContain("lg:items-center")
    expect(overlay.className).toContain("overflow-y-auto")
  })

  it("closes when Sulje is clicked or the backdrop is clicked", async () => {
    const { user } = await renderAuthenticatedApp()

    const nav = screen.getByRole("navigation")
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

  it("loads the food guide for the active pet", async () => {
    await renderAuthenticatedApp()

    await waitFor(() => {
      expect(foodGuideApi.get).toHaveBeenCalledWith(mockPet.id)
    })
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

    const nav = screen.getByRole("navigation")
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

    await user.click(screen.getByRole("button", { name: /rokote/i }))

    expect(screen.getByText("Poroa")).toBeInTheDocument()
    expect(screen.queryByText("Kanaa")).not.toBeInTheDocument()
  })
})
