import { afterEach, describe, expect, it, vi } from "vitest"
import { createSupabaseStorageClient } from "./supabaseStorageClient.js"

const creds = { url: "https://example.supabase.co", serviceRoleKey: "service-role-key" }

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("listAllObjects", () => {
  it("recurses into folders and collects files with metadata", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse((init?.body as string) ?? "{}")
      expect(init?.method).toBe("POST")
      expect((init?.headers as Record<string, string>).apikey).toBe("service-role-key")

      if (body.prefix === "") {
        return jsonResponse([{ name: "pet-1", id: null, metadata: null }])
      }
      if (body.prefix === "pet-1/") {
        return jsonResponse([
          { name: "old.jpg", id: "obj-1", metadata: { size: 123, mimetype: "image/jpeg" } },
          { name: "sub", id: null, metadata: null },
        ])
      }
      if (body.prefix === "pet-1/sub/") {
        return jsonResponse([{ name: "nested.png", id: "obj-2", metadata: { size: 456, mimetype: "image/png" } }])
      }
      throw new Error(`unexpected prefix ${body.prefix}`)
    })
    vi.stubGlobal("fetch", fetchMock)

    const client = createSupabaseStorageClient(creds)
    const objects = await client.listAllObjects("entry_images")

    expect(objects).toEqual([
      { path: "pet-1/old.jpg", size: 123, mimetype: "image/jpeg" },
      { path: "pet-1/sub/nested.png", size: 456, mimetype: "image/png" },
    ])
  })

  it("paginates when a folder returns a full page", async () => {
    const fullPage = Array.from({ length: 1000 }, (_, i) => ({
      name: `file-${i}.jpg`,
      id: `obj-${i}`,
      metadata: { size: 1, mimetype: "image/jpeg" },
    }))
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse((init?.body as string) ?? "{}")
      if (body.offset === 0) return jsonResponse(fullPage)
      return jsonResponse([{ name: "file-1000.jpg", id: "obj-1000", metadata: { size: 1, mimetype: "image/jpeg" } }])
    })
    vi.stubGlobal("fetch", fetchMock)

    const client = createSupabaseStorageClient(creds)
    const objects = await client.listAllObjects("entry_images")

    expect(objects).toHaveLength(1001)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("throws with the status and body when a list call fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("nope", { status: 500 }))
    )
    const client = createSupabaseStorageClient(creds)
    await expect(client.listAllObjects("entry_images")).rejects.toThrow(/500/)
  })
})

describe("downloadObject", () => {
  it("returns the buffer and content type on success", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      expect(url).toBe("https://example.supabase.co/storage/v1/object/entry_images/pet-1/old.jpg")
      return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { "content-type": "image/jpeg" } })
    })
    vi.stubGlobal("fetch", fetchMock)

    const client = createSupabaseStorageClient(creds)
    const result = await client.downloadObject("entry_images", "pet-1/old.jpg")

    expect(result?.contentType).toBe("image/jpeg")
    expect(Buffer.from(result?.data ?? []).equals(Buffer.from([1, 2, 3]))).toBe(true)
  })

  it("returns null on 404", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("not found", { status: 404 }))
    )
    const client = createSupabaseStorageClient(creds)
    const result = await client.downloadObject("entry_images", "pet-1/missing.jpg")
    expect(result).toBeNull()
  })

  it("URL-encodes path segments", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      expect(url).toContain("pet%201/file%20name.jpg")
      return new Response(new Uint8Array([]), { status: 200 })
    })
    vi.stubGlobal("fetch", fetchMock)
    const client = createSupabaseStorageClient(creds)
    await client.downloadObject("entry_images", "pet 1/file name.jpg")
  })

  it("throws with the status and body on a non-404 failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("boom", { status: 500 }))
    )
    const client = createSupabaseStorageClient(creds)
    await expect(client.downloadObject("entry_images", "pet-1/old.jpg")).rejects.toThrow(/500/)
  })
})

describe("request timeout", () => {
  it("aborts a call that never resolves once the configured timeout elapses", async () => {
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("The operation was aborted.", "AbortError")))
      })
    })
    vi.stubGlobal("fetch", fetchMock)

    const client = createSupabaseStorageClient(creds, 20)
    await expect(client.downloadObject("entry_images", "pet-1/old.jpg")).rejects.toThrow(/aborted/i)
  })
})

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } })
}
