import type { FastifyInstance } from "fastify"
import { beforeAll, describe, expect, it } from "vitest"
import { buildApp } from "../src/app.js"
import { readImageFile } from "../src/lib/imageStorage.js"
import { authedInject, registerUser } from "./support/client.js"
import { buildMultipartUpload } from "./support/multipart.js"

// PNG magic bytes followed by arbitrary body - enough for the server's
// content-sniffing check, which only looks at the header.
const PNG_BYTES = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from("fake-png-body"),
])

let app: FastifyInstance

beforeAll(async () => {
  app = await buildApp()
  await app.ready()
})

const createPet = async (cookie: string) => {
  const created = await authedInject(app, cookie, { method: "POST", url: "/pets", payload: { name: "Aamos", species: "lizard" } })
  return created.json().pet.id as string
}

const createEntry = async (cookie: string, petId: string) => {
  const created = await authedInject(app, cookie, {
    method: "POST",
    url: `/pets/${petId}/entries`,
    payload: { date: "2026-07-01" },
  })
  return created.json().entry.id as string
}

const inviteAndClaim = async (ownerCookie: string, petId: string, memberCookie: string, email: string, role: string) => {
  await authedInject(app, ownerCookie, { method: "POST", url: `/pets/${petId}/members`, payload: { email, role } })
  await authedInject(app, memberCookie, { method: "POST", url: "/pet-memberships/claim" })
}

const uploadImage = (
  cookie: string,
  petId: string,
  entryId: string,
  options: { mimeType?: string; data?: Buffer } = {}
) => {
  const { body, headers } = buildMultipartUpload({
    filename: "photo.png",
    mimeType: options.mimeType ?? "image/png",
    data: options.data ?? PNG_BYTES,
  })
  return authedInject(app, cookie, { method: "POST", url: `/pets/${petId}/entries/${entryId}/images`, payload: body, headers })
}

describe("POST /pets/:petId/entries/:entryId/images", () => {
  it("rejects a non-member with 404", async () => {
    const { cookie: owner } = await registerUser(app, "images-upload-owner@example.com")
    const { cookie: stranger } = await registerUser(app, "images-upload-stranger@example.com")
    const petId = await createPet(owner)
    const entryId = await createEntry(owner, petId)

    const response = await uploadImage(stranger, petId, entryId)
    expect(response.statusCode).toBe(404)
  })

  it("rejects a viewer with 403", async () => {
    const { cookie: owner } = await registerUser(app, "images-upload-owner2@example.com")
    const { cookie: viewer, response: viewerRegistered } = await registerUser(app, "images-upload-viewer@example.com")
    const petId = await createPet(owner)
    const entryId = await createEntry(owner, petId)
    await inviteAndClaim(owner, petId, viewer, viewerRegistered.json().user.email, "viewer")

    const response = await uploadImage(viewer, petId, entryId)
    expect(response.statusCode).toBe(403)
  })

  it("rejects a file whose real bytes aren't a supported image, even with an image Content-Type", async () => {
    const { cookie: owner } = await registerUser(app, "images-upload-badtype@example.com")
    const petId = await createPet(owner)
    const entryId = await createEntry(owner, petId)

    const response = await uploadImage(owner, petId, entryId, {
      mimeType: "image/png",
      data: Buffer.from("this is not actually a png"),
    })
    expect(response.statusCode).toBe(415)
  })

  it("accepts real image bytes even when the declared Content-Type lies about the type", async () => {
    const { cookie: owner } = await registerUser(app, "images-upload-lying-type@example.com")
    const petId = await createPet(owner)
    const entryId = await createEntry(owner, petId)

    const response = await uploadImage(owner, petId, entryId, { mimeType: "text/plain" })
    expect(response.statusCode).toBe(201)
    expect(response.json().path).toMatch(/\.png$/)
  })

  it("lets an editor upload an image and appends it to imagePaths", async () => {
    const { cookie: owner } = await registerUser(app, "images-upload-owner3@example.com")
    const petId = await createPet(owner)
    const entryId = await createEntry(owner, petId)

    const response = await uploadImage(owner, petId, entryId)
    expect(response.statusCode).toBe(201)

    const body = response.json()
    expect(body.entry.imagePaths).toEqual([body.path])
    expect(body.path).toMatch(new RegExp(`^${petId}/${entryId}/.+\\.png$`))
    expect(body.url).toMatch(/^\/storage\/image\?/)
  })

  it("enforces the max-3-images-per-entry limit with 409", async () => {
    const { cookie: owner } = await registerUser(app, "images-upload-limit@example.com")
    const petId = await createPet(owner)
    const entryId = await createEntry(owner, petId)

    for (let i = 0; i < 3; i++) {
      const response = await uploadImage(owner, petId, entryId)
      expect(response.statusCode).toBe(201)
    }

    const response = await uploadImage(owner, petId, entryId)
    expect(response.statusCode).toBe(409)
  })
})

describe("GET /pets/:petId/entries/:entryId/images/signed-url and /storage/image", () => {
  it("issues a signed URL that serves the uploaded image bytes", async () => {
    const { cookie: owner } = await registerUser(app, "images-signed-owner@example.com")
    const petId = await createPet(owner)
    const entryId = await createEntry(owner, petId)

    const uploaded = await uploadImage(owner, petId, entryId)
    const { path } = uploaded.json()

    const signed = await authedInject(app, owner, {
      method: "GET",
      url: `/pets/${petId}/entries/${entryId}/images/signed-url?path=${encodeURIComponent(path)}`,
    })
    expect(signed.statusCode).toBe(200)
    const { url } = signed.json()

    const served = await app.inject({ method: "GET", url })
    expect(served.statusCode).toBe(200)
    expect(served.headers["content-type"]).toBe("image/png")
    expect(served.rawPayload).toEqual(PNG_BYTES)
  })

  it("rejects a tampered signature with 403", async () => {
    const { cookie: owner } = await registerUser(app, "images-signed-tamper@example.com")
    const petId = await createPet(owner)
    const entryId = await createEntry(owner, petId)

    const uploaded = await uploadImage(owner, petId, entryId)
    const { path } = uploaded.json()

    const signed = await authedInject(app, owner, {
      method: "GET",
      url: `/pets/${petId}/entries/${entryId}/images/signed-url?path=${encodeURIComponent(path)}`,
    })
    const { url } = signed.json()
    const tamperedUrl = url.replace(/signature=([0-9a-f]+)/, (_match: string, sig: string) => {
      const flippedChar = sig[0] === "0" ? "1" : "0"
      return `signature=${flippedChar}${sig.slice(1)}`
    })

    const tampered = await app.inject({ method: "GET", url: tamperedUrl })
    expect(tampered.statusCode).toBe(403)
  })

  it("returns 404 for a path that isn't on this entry", async () => {
    const { cookie: owner } = await registerUser(app, "images-signed-missing@example.com")
    const petId = await createPet(owner)
    const entryId = await createEntry(owner, petId)

    const response = await authedInject(app, owner, {
      method: "GET",
      url: `/pets/${petId}/entries/${entryId}/images/signed-url?path=${encodeURIComponent("nope.png")}`,
    })
    expect(response.statusCode).toBe(404)
  })
})

describe("DELETE /pets/:petId/entries/:entryId/images", () => {
  it("removes the path from imagePaths and it stops resolving to a signed URL", async () => {
    const { cookie: owner } = await registerUser(app, "images-delete-owner@example.com")
    const petId = await createPet(owner)
    const entryId = await createEntry(owner, petId)

    const uploaded = await uploadImage(owner, petId, entryId)
    const { path } = uploaded.json()

    const deleted = await authedInject(app, owner, {
      method: "DELETE",
      url: `/pets/${petId}/entries/${entryId}/images`,
      payload: { path },
    })
    expect(deleted.statusCode).toBe(200)
    expect(deleted.json().entry.imagePaths).toEqual([])

    const signed = await authedInject(app, owner, {
      method: "GET",
      url: `/pets/${petId}/entries/${entryId}/images/signed-url?path=${encodeURIComponent(path)}`,
    })
    expect(signed.statusCode).toBe(404)

    // Not just "the DB forgot about it" - the file is actually gone from disk.
    await expect(readImageFile(path)).resolves.toBeNull()
  })

  it("returns 404 for a path that isn't on this entry", async () => {
    const { cookie: owner } = await registerUser(app, "images-delete-missing@example.com")
    const petId = await createPet(owner)
    const entryId = await createEntry(owner, petId)

    const response = await authedInject(app, owner, {
      method: "DELETE",
      url: `/pets/${petId}/entries/${entryId}/images`,
      payload: { path: "nope.png" },
    })
    expect(response.statusCode).toBe(404)
  })
})
