import type { FastifyInstance } from "fastify"
import { beforeAll, describe, expect, it } from "vitest"
import { buildApp } from "../src/app.js"
import { readImageFile } from "../src/lib/imageStorage.js"
import { authedInject, registerUser } from "./support/client.js"
import { buildMultipartUpload } from "./support/multipart.js"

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

const uploadPhoto = (cookie: string, petId: string, options: { mimeType?: string; data?: Buffer } = {}) => {
  const { body, headers } = buildMultipartUpload({
    filename: "photo.png",
    mimeType: options.mimeType ?? "image/png",
    data: options.data ?? PNG_BYTES,
  })
  return authedInject(app, cookie, { method: "PUT", url: `/pets/${petId}/photo`, payload: body, headers })
}

describe("pet profile photo", () => {
  it("stores a photo and exposes a signed photoUrl", async () => {
    const { cookie } = await registerUser(app, "pet-photo-owner@example.com")
    const petId = await createPet(cookie)

    const response = await uploadPhoto(cookie, petId)
    expect(response.statusCode).toBe(200)
    const { pet } = response.json()
    expect(pet.photoPath).toMatch(new RegExp(`^${petId}/profile/.+\\.png$`))
    expect(pet.photoUrl).toContain("/storage/image?")
    expect(await readImageFile(pet.photoPath)).not.toBeNull()

    const fetched = await authedInject(app, cookie, { method: "GET", url: `/pets/${petId}` })
    expect(fetched.json().pet.photoUrl).toContain("/storage/image?")
  })

  it("replaces the previous photo file", async () => {
    const { cookie } = await registerUser(app, "pet-photo-replace@example.com")
    const petId = await createPet(cookie)

    const first = (await uploadPhoto(cookie, petId)).json().pet.photoPath as string
    const second = (await uploadPhoto(cookie, petId)).json().pet.photoPath as string

    expect(second).not.toBe(first)
    expect(await readImageFile(first)).toBeNull()
    expect(await readImageFile(second)).not.toBeNull()
  })

  it("rejects non-image content even when declared as an image", async () => {
    const { cookie } = await registerUser(app, "pet-photo-bad@example.com")
    const petId = await createPet(cookie)

    const response = await uploadPhoto(cookie, petId, { data: Buffer.from("not an image") })
    expect(response.statusCode).toBe(415)
  })

  it("rejects a non-owner with 404", async () => {
    const { cookie: owner } = await registerUser(app, "pet-photo-owner2@example.com")
    const { cookie: stranger } = await registerUser(app, "pet-photo-stranger@example.com")
    const petId = await createPet(owner)

    expect((await uploadPhoto(stranger, petId)).statusCode).toBe(404)
  })

  it("removes the photo", async () => {
    const { cookie } = await registerUser(app, "pet-photo-remove@example.com")
    const petId = await createPet(cookie)
    const path = (await uploadPhoto(cookie, petId)).json().pet.photoPath as string

    const response = await authedInject(app, cookie, { method: "DELETE", url: `/pets/${petId}/photo` })
    expect(response.statusCode).toBe(200)
    expect(response.json().pet.photoUrl).toBeNull()
    expect(await readImageFile(path)).toBeNull()
  })
})
