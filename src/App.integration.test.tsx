import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import App from "./App"
import { supabase } from "./supabaseClient"
import { mockPet } from "./test/createSupabaseMock"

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
    window.localStorage.setItem("aamos-theme", "light")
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
      expect(supabase.from).toHaveBeenCalledWith("food_guide")
    })

    const foodGuideBuilders = vi
      .mocked(supabase.from)
      .mock.results.filter((_, index) => vi.mocked(supabase.from).mock.calls[index][0] === "food_guide")
      .map((result) => result.value as { eq: ReturnType<typeof vi.fn> })

    expect(foodGuideBuilders.length).toBeGreaterThan(0)
    foodGuideBuilders.forEach((builder) => {
      expect(builder.eq).toHaveBeenCalledWith("pet_id", mockPet.id)
    })
  })
})
