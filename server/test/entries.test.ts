import type { FastifyInstance } from "fastify"
import { beforeAll, describe, expect, it } from "vitest"
import { buildApp } from "../src/app.js"
import { authedInject, registerUser } from "./support/client.js"

let app: FastifyInstance

beforeAll(async () => {
  app = await buildApp()
  await app.ready()
})

const createPet = async (cookie: string) => {
  const created = await authedInject(app, cookie, { method: "POST", url: "/pets", payload: { name: "Aamos", species: "lizard" } })
  return created.json().pet.id as string
}

describe("POST /pets/:petId/entries validation", () => {
  it("rejects a malformed date with 400 instead of a DB error", async () => {
    const { cookie: owner } = await registerUser(app, "entries-validate-date@example.com")
    const petId = await createPet(owner)

    const response = await authedInject(app, owner, {
      method: "POST",
      url: `/pets/${petId}/entries`,
      payload: { date: "not-a-date" },
    })
    expect(response.statusCode).toBe(400)
  })

  it("rejects a non-numeric weight with 400 instead of a DB error", async () => {
    const { cookie: owner } = await registerUser(app, "entries-validate-weight@example.com")
    const petId = await createPet(owner)

    const response = await authedInject(app, owner, {
      method: "POST",
      url: `/pets/${petId}/entries`,
      payload: { date: "2026-07-30", weight: "heavy" },
    })
    expect(response.statusCode).toBe(400)
  })
})

describe("POST /pets/:petId/entries client-supplied id", () => {
  it("stores the entry under the id the client generated", async () => {
    const { cookie: owner } = await registerUser(app, "entries-client-id@example.com")
    const petId = await createPet(owner)
    const id = "11111111-2222-4333-8444-555555555555"

    const response = await authedInject(app, owner, {
      method: "POST",
      url: `/pets/${petId}/entries`,
      payload: { id, date: "2026-07-30" },
    })

    expect(response.statusCode).toBe(201)
    expect(response.json().entry.id).toBe(id)
  })

  it("rejects a replayed id with 409 so the offline queue can drop the mutation", async () => {
    const { cookie: owner } = await registerUser(app, "entries-replay-id@example.com")
    const petId = await createPet(owner)
    const id = "66666666-7777-4888-8999-000000000000"
    const payload = { id, date: "2026-07-30" }

    const first = await authedInject(app, owner, { method: "POST", url: `/pets/${petId}/entries`, payload })
    expect(first.statusCode).toBe(201)

    const replay = await authedInject(app, owner, { method: "POST", url: `/pets/${petId}/entries`, payload })
    expect(replay.statusCode).toBe(409)
  })

  it("still generates an id when the client does not supply one", async () => {
    const { cookie: owner } = await registerUser(app, "entries-server-id@example.com")
    const petId = await createPet(owner)

    const response = await authedInject(app, owner, {
      method: "POST",
      url: `/pets/${petId}/entries`,
      payload: { date: "2026-07-30" },
    })

    expect(response.statusCode).toBe(201)
    expect(response.json().entry.id).toEqual(expect.any(String))
  })
})

describe("POST /pets/:petId/entries", () => {
  it("rejects a non-owner with 404", async () => {
    const { cookie: owner } = await registerUser(app, "entries-create-owner@example.com")
    const { cookie: stranger } = await registerUser(app, "entries-create-stranger@example.com")
    const petId = await createPet(owner)

    const response = await authedInject(app, stranger, {
      method: "POST",
      url: `/pets/${petId}/entries`,
      payload: { date: "2026-07-30" },
    })
    expect(response.statusCode).toBe(404)
  })

  it("lets the owner create an entry owned by themselves", async () => {
    const { cookie: owner, response: ownerRegistered } = await registerUser(app, "entries-create-owner3@example.com")
    const petId = await createPet(owner)

    const response = await authedInject(app, owner, {
      method: "POST",
      url: `/pets/${petId}/entries`,
      payload: {
        date: "2026-07-30",
        food: "salaattia",
        weight: 12.5,
        hasPooped: true,
        careFlags: { misted: true },
      },
    })

    expect(response.statusCode).toBe(201)
    const { entry } = response.json()
    expect(entry).toMatchObject({
      petId,
      userId: ownerRegistered.json().user.id,
      food: "salaattia",
      weight: "12.5",
      hasPooped: true,
      careFlags: { misted: true },
    })
  })
})

describe("GET /pets/:petId/entries", () => {
  it("lists entries scoped to the pet for the owner, newest first", async () => {
    const { cookie: owner } = await registerUser(app, "entries-list-owner@example.com")
    const petId = await createPet(owner)

    await authedInject(app, owner, { method: "POST", url: `/pets/${petId}/entries`, payload: { date: "2026-07-01" } })
    await authedInject(app, owner, { method: "POST", url: `/pets/${petId}/entries`, payload: { date: "2026-07-15" } })

    const response = await authedInject(app, owner, { method: "GET", url: `/pets/${petId}/entries` })
    const { entries } = response.json()

    expect(entries).toHaveLength(2)
    expect(entries[0].date).toBe("2026-07-15")
  })
})

describe("PATCH /pets/:petId/entries/:entryId", () => {
  it("updates an entry and returns 404 for an entry from another pet", async () => {
    const { cookie: owner } = await registerUser(app, "entries-update-owner@example.com")
    const petId = await createPet(owner)
    const otherPetId = await createPet(owner)

    const created = await authedInject(app, owner, { method: "POST", url: `/pets/${petId}/entries`, payload: { date: "2026-07-01" } })
    const entryId = created.json().entry.id

    const wrongPet = await authedInject(app, owner, {
      method: "PATCH",
      url: `/pets/${otherPetId}/entries/${entryId}`,
      payload: { food: "matoja" },
    })
    expect(wrongPet.statusCode).toBe(404)

    const response = await authedInject(app, owner, {
      method: "PATCH",
      url: `/pets/${petId}/entries/${entryId}`,
      payload: { food: "matoja" },
    })
    expect(response.statusCode).toBe(200)
    expect(response.json().entry).toMatchObject({ food: "matoja" })
  })
})

describe("DELETE /pets/:petId/entries/:entryId", () => {
  it("deletes an entry", async () => {
    const { cookie: owner } = await registerUser(app, "entries-delete-owner@example.com")
    const petId = await createPet(owner)

    const created = await authedInject(app, owner, { method: "POST", url: `/pets/${petId}/entries`, payload: { date: "2026-07-01" } })
    const entryId = created.json().entry.id

    const response = await authedInject(app, owner, { method: "DELETE", url: `/pets/${petId}/entries/${entryId}` })
    expect(response.statusCode).toBe(200)

    const followUp = await authedInject(app, owner, { method: "GET", url: `/pets/${petId}/entries/${entryId}` })
    expect(followUp.statusCode).toBe(404)
  })
})

describe("entry imagePaths validation", () => {
  it("rejects image paths that belong to another pet", async () => {
    const { cookie: owner } = await registerUser(app, "entries-foreign-path@example.com")
    const petId = await createPet(owner)
    const otherPetId = await createPet(owner)

    const response = await authedInject(app, owner, {
      method: "POST",
      url: `/pets/${petId}/entries`,
      payload: { date: "2026-07-30", imagePaths: [`${otherPetId}/22222222-2222-4333-8444-555555555555/a.jpg`] },
    })
    expect(response.statusCode).toBe(400)
  })

  it("rejects more than three image paths and traversal-style paths on update", async () => {
    const { cookie: owner } = await registerUser(app, "entries-bad-paths@example.com")
    const petId = await createPet(owner)
    const id = "33333333-2222-4333-8444-555555555555"
    await authedInject(app, owner, { method: "POST", url: `/pets/${petId}/entries`, payload: { id, date: "2026-07-30" } })

    const tooMany = Array.from({ length: 4 }, (_, i) => `${petId}/${id}/${i}.jpg`)
    const many = await authedInject(app, owner, {
      method: "PATCH", url: `/pets/${petId}/entries/${id}`, payload: { imagePaths: tooMany },
    })
    expect(many.statusCode).toBe(400)

    const traversal = await authedInject(app, owner, {
      method: "PATCH", url: `/pets/${petId}/entries/${id}`, payload: { imagePaths: [`${petId}/../x/a.jpg`] },
    })
    expect(traversal.statusCode).toBe(400)

    const ok = await authedInject(app, owner, {
      method: "PATCH", url: `/pets/${petId}/entries/${id}`, payload: { imagePaths: [`${petId}/${id}/a.jpg`] },
    })
    expect(ok.statusCode).toBe(200)
  })
})
