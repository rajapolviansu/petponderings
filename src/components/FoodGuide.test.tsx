import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import FoodGuide from "./FoodGuide"
import { foodGuideApi } from "../apiClient"
import { mockPet, mockSession } from "../test/createApiClientMock"

describe("FoodGuide", () => {
  it("saves guide text for the selected pet with pet_id", async () => {
    const user = userEvent.setup()
    render(<FoodGuide userId={mockSession.user.id} petId={mockPet.id} petName={mockPet.name} />)

    expect(await screen.findByText(new RegExp(`Ruokaopas: ${mockPet.name}`))).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /^muokkaa$/i }))
    await user.clear(screen.getByRole("textbox"))
    await user.type(screen.getByRole("textbox"), "Uusi jaettu ruokaopas")
    await user.click(screen.getByRole("button", { name: /tallenna ruokaopas/i }))

    await waitFor(() => {
      expect(foodGuideApi.save).toHaveBeenCalled()
    })

    // The server derives user_id and updated_at from the session, so the
    // request carries only the pet, the text and the food lists.
    const saveCalls = vi.mocked(foodGuideApi.save).mock.calls
    expect(saveCalls[saveCalls.length - 1]).toEqual([
      mockPet.id,
      "Uusi jaettu ruokaopas",
      expect.any(Object)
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
