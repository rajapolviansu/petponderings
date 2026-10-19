import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { PrivacyPolicyContent } from "./PrivacyPolicy"

describe("PrivacyPolicyContent", () => {
  it("links the Backblaze data processing addendum", () => {
    render(<PrivacyPolicyContent />)

    const link = screen.getByRole("link", { name: "https://www.backblaze.com/company/dpa.html" })
    expect(link).toHaveAttribute("href", "https://www.backblaze.com/company/dpa.html")
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"))
  })
})
