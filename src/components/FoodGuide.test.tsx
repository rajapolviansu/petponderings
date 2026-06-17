import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import FoodGuide from "./FoodGuide"
import { supabase } from "../supabaseClient"
import { mockPet, mockSession } from "../test/createSupabaseMock"

interface TestQueryError {
  code?: string
  message: string
}

function createTestQueryBuilder<T>(data: T, error: TestQueryError | null = null) {
  const response = { data, error }
  const builder = {
    select: vi.fn(),
    eq: vi.fn(),
    upsert: vi.fn(),
    maybeSingle: vi.fn(),
  }

  builder.select.mockReturnValue(builder)
  builder.eq.mockReturnValue(builder)
  builder.upsert.mockResolvedValue(response)
  builder.maybeSingle.mockResolvedValue(response)

  return builder
}

describe("FoodGuide", () => {
  it("saves guide text for the selected pet", async () => {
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

  it("falls back to the legacy user guide when the pet id column is missing", async () => {
    const petScopedBuilder = createTestQueryBuilder(null, {
      code: "42703",
      message: "column food_guide.pet_id does not exist",
    })
    const legacyBuilder = createTestQueryBuilder({
      user_id: mockSession.user.id,
      content: "Vanha käyttäjäkohtainen ruokaopas",
      food_lists: null,
      updated_at: "2024-01-01T00:00:00.000Z",
    })
    const foodGuideBuilders = [petScopedBuilder, legacyBuilder]

    vi.mocked(supabase.from).mockImplementation(((table: string) => {
      if (table === "food_guide") {
        return foodGuideBuilders.shift() ?? legacyBuilder
      }

      return createTestQueryBuilder([])
    }) as unknown as typeof supabase.from)

    render(<FoodGuide userId={mockSession.user.id} petId={mockPet.id} petName={mockPet.name} />)

    expect(await screen.findByText("Vanha käyttäjäkohtainen ruokaopas")).toBeInTheDocument()
    expect(screen.queryByText(/column food_guide\.pet_id does not exist/i)).not.toBeInTheDocument()
    expect(petScopedBuilder.eq).toHaveBeenCalledWith("pet_id", mockPet.id)
    expect(legacyBuilder.eq).toHaveBeenCalledWith("user_id", mockSession.user.id)
  })

  it("asks the user to select a pet before opening a guide", () => {
    render(<FoodGuide userId={mockSession.user.id} petId={null} />)

    expect(screen.getByText(/valitse tai luo lemmikki/i)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /^muokkaa$/i })).not.toBeInTheDocument()
  })
})
