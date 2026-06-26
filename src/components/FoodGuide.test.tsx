import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import FoodGuide from "./FoodGuide"
import { supabase } from "../supabaseClient"
import { mockPet, mockSession } from "../test/createSupabaseMock"

describe("FoodGuide", () => {
  it("saves guide text for the selected pet with pet_id", async () => {
    const user = userEvent.setup()
    render(<FoodGuide userId={mockSession.user.id} petId={mockPet.id} petName={mockPet.name} />)

    expect(await screen.findByText(new RegExp(`Ruokaopas: ${mockPet.name}`))).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /^muokkaa$/i }))
    await user.clear(screen.getByRole("textbox"))
    await user.type(screen.getByRole("textbox"), "Uusi jaettu ruokaopas")
    await user.click(screen.getByRole("button", { name: /tallenna ruokaopas/i }))

    const foodGuideBuilders = vi
      .mocked(supabase.from)
      .mock.results.filter((_, index) => vi.mocked(supabase.from).mock.calls[index][0] === "food_guide")
      .map((result) => result.value as { upsert: ReturnType<typeof vi.fn> })

    await waitFor(() => {
      expect(foodGuideBuilders.some((builder) => builder.upsert.mock.calls.length > 0)).toBe(true)
    })

    const saveCalls = foodGuideBuilders.flatMap((builder) => builder.upsert.mock.calls)
    const saveCall = saveCalls[saveCalls.length - 1]
    expect(saveCall).toEqual([
      expect.objectContaining({
        pet_id: mockPet.id,
        user_id: mockSession.user.id,
        content: "Uusi jaettu ruokaopas"
      }),
      { onConflict: "pet_id" }
    ])
  })

  it("asks the user to select a pet before opening a guide", () => {
    render(<FoodGuide userId={mockSession.user.id} petId={null} />)

    expect(screen.getByText(/valitse tai luo lemmikki/i)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /^muokkaa$/i })).not.toBeInTheDocument()
  })

  it("shows pet name in the default guide when pet is selected", async () => {
    render(<FoodGuide userId={mockSession.user.id} petId={mockPet.id} petName={mockPet.name} />)

    expect(await screen.findByText(new RegExp(`Ruokaopas: ${mockPet.name}`))).toBeInTheDocument()
  })

  it("shows generic pet name when petName is not provided", async () => {
    render(<FoodGuide userId={mockSession.user.id} petId={mockPet.id} petName={null} />)

    expect(await screen.findByText(/Ruokaopas: lemmikki/)).toBeInTheDocument()
  })
})
