import { afterEach, describe, expect, it, vi } from "vitest"

// This file exercises the real module — every other test file relies on the
// global mock registered in test/setup.ts, so it must be turned off here.
vi.unmock("./apiClient")

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe("apiWsUrl", () => {
  it("rewrites an absolute http(s) base to ws(s)", async () => {
    vi.stubEnv("VITE_API_URL", "https://api.example.com")
    const { apiWsUrl } = await import("./apiClient")
    expect(apiWsUrl("/realtime")).toBe("wss://api.example.com/realtime")
  })

  it("derives ws(s)://host from the page for a relative same-origin base", async () => {
    // Matches VITE_API_URL=/api, the docker-compose.yml default now that
    // nginx.conf.template reverse-proxies /api/* same-origin — there's no
    // absolute origin here to rewrite the scheme of, unlike the case above.
    vi.stubEnv("VITE_API_URL", "/api")
    const { apiWsUrl } = await import("./apiClient")

    const expectedProtocol = window.location.protocol === "https:" ? "wss:" : "ws:"
    expect(apiWsUrl("/realtime")).toBe(`${expectedProtocol}//${window.location.host}/api/realtime`)
  })
})
