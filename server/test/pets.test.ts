import type { FastifyInstance } from "fastify"
import { beforeAll, describe, expect, it } from "vitest"
import { buildApp } from "../src/app.js"
import { authedInject, registerUser } from "./support/client.js"

let app: FastifyInstance

beforeAll(async () => {
  app = await buildApp()
  await app.ready()
})

describe("POST /pets", () => {
  it("requires authentication", async () => {
    const response = await app.inject({ method: "POST", url: "/pets", payload: { name: "Aamos", species: "lizard" } })
    expect(response.statusCode).toBe(401)
  })

  it("rejects an invalid species", async () => {
    const { cookie } = await registerUser(app, "pets-invalid-species@example.com")
    const response = await authedInject(app, cookie, {
      method: "POST",
      url: "/pets",
      payload: { name: "Aamos", species: "dragon" },
    })
    expect(response.statusCode).toBe(400)
  })

  it("creates a pet, makes the creator an accepted owner, and invites other members", async () => {
    const { cookie, response: registered } = await registerUser(app, "pets-create-owner@example.com")
    const ownerEmail = registered.json().user.email as string

    const response = await authedInject(app, cookie, {
      method: "POST",
      url: "/pets",
      payload: { name: "Aamos", species: "lizard", memberEmails: ["friend@example.com", ownerEmail] },
    })

    expect(response.statusCode).toBe(201)
    const { pet } = response.json()
    expect(pet).toMatchObject({ name: "Aamos", species: "lizard" })

    const membersResponse = await authedInject(app, cookie, { method: "GET", url: `/pets/${pet.id}/members` })
    const { members } = membersResponse.json()
    expect(members).toHaveLength(2)

    const ownerMember = members.find((m: any) => m.email === ownerEmail)
    expect(ownerMember).toMatchObject({ role: "owner" })
    expect(ownerMember.acceptedAt).not.toBeNull()

    const invitedMember = members.find((m: any) => m.email === "friend@example.com")
    expect(invitedMember).toMatchObject({ role: "owner", userId: null })
    expect(invitedMember.acceptedAt).toBeNull()
  })

  it("stores an optional breed and age", async () => {
    const { cookie } = await registerUser(app, "pets-create-breed-age@example.com")

    const response = await authedInject(app, cookie, {
      method: "POST",
      url: "/pets",
      payload: { name: "Ruusu", species: "cat", breed: "Sfinx", age: 2.5 },
    })

    expect(response.statusCode).toBe(201)
    const { pet } = response.json()
    expect(pet).toMatchObject({ name: "Ruusu", species: "cat", breed: "Sfinx", age: "2.5" })
  })

  it("rejects a negative age", async () => {
    const { cookie } = await registerUser(app, "pets-create-negative-age@example.com")

    const response = await authedInject(app, cookie, {
      method: "POST",
      url: "/pets",
      payload: { name: "Aamos", species: "lizard", age: -1 },
    })

    expect(response.statusCode).toBe(400)
  })

  it("rejects a non-numeric age string instead of storing it verbatim", async () => {
    const { cookie } = await registerUser(app, "pets-create-nonnumeric-age@example.com")

    const response = await authedInject(app, cookie, {
      method: "POST",
      url: "/pets",
      payload: { name: "Aamos", species: "lizard", age: "not-a-number" },
    })

    expect(response.statusCode).toBe(400)
  })

  it("normalizes an age given in a non-canonical numeric form before storing it", async () => {
    const { cookie } = await registerUser(app, "pets-create-hex-age@example.com")

    const response = await authedInject(app, cookie, {
      method: "POST",
      url: "/pets",
      payload: { name: "Aamos", species: "lizard", age: "0x10" },
    })

    expect(response.statusCode).toBe(201)
    expect(response.json().pet).toMatchObject({ age: "16" })
  })

  it("stores optional notes", async () => {
    const { cookie } = await registerUser(app, "pets-create-notes@example.com")

    const response = await authedInject(app, cookie, {
      method: "POST",
      url: "/pets",
      payload: { name: "Ruusu", species: "cat", notes: "Allerginen kananlihalle" },
    })

    expect(response.statusCode).toBe(201)
    expect(response.json().pet).toMatchObject({ notes: "Allerginen kananlihalle" })
  })

  it("treats a whitespace-only breed as not provided", async () => {
    const { cookie } = await registerUser(app, "pets-create-blank-breed@example.com")

    const response = await authedInject(app, cookie, {
      method: "POST",
      url: "/pets",
      payload: { name: "Aamos", species: "lizard", breed: "   " },
    })

    expect(response.statusCode).toBe(201)
    expect(response.json().pet.breed).toBeNull()
  })
})

describe("GET /pets", () => {
  it("only lists pets the caller is an accepted member of", async () => {
    const { cookie: cookieA } = await registerUser(app, "pets-list-a@example.com")
    const { cookie: cookieB } = await registerUser(app, "pets-list-b@example.com")

    await authedInject(app, cookieA, { method: "POST", url: "/pets", payload: { name: "A's pet", species: "cat" } })
    await authedInject(app, cookieB, { method: "POST", url: "/pets", payload: { name: "B's pet", species: "dog" } })

    const response = await authedInject(app, cookieA, { method: "GET", url: "/pets" })
    const { pets } = response.json()

    expect(pets).toHaveLength(1)
    expect(pets[0]).toMatchObject({ name: "A's pet" })
  })
})

describe("GET /pets/:petId", () => {
  it("returns 404 for a non-member", async () => {
    const { cookie: owner } = await registerUser(app, "pets-get-owner@example.com")
    const { cookie: stranger } = await registerUser(app, "pets-get-stranger@example.com")

    const created = await authedInject(app, owner, { method: "POST", url: "/pets", payload: { name: "Aamos", species: "lizard" } })
    const petId = created.json().pet.id

    const response = await authedInject(app, stranger, { method: "GET", url: `/pets/${petId}` })
    expect(response.statusCode).toBe(404)
  })
})

describe("PATCH /pets/:petId", () => {
  it("lets an owner rename the pet", async () => {
    const { cookie } = await registerUser(app, "pets-patch-owner@example.com")
    const created = await authedInject(app, cookie, { method: "POST", url: "/pets", payload: { name: "Aamos", species: "lizard" } })
    const petId = created.json().pet.id

    const response = await authedInject(app, cookie, { method: "PATCH", url: `/pets/${petId}`, payload: { name: "Aamos II" } })
    expect(response.statusCode).toBe(200)
    expect(response.json().pet).toMatchObject({ name: "Aamos II" })
  })

  it("lets an owner fill in breed, age, and notes after creation", async () => {
    const { cookie } = await registerUser(app, "pets-patch-details@example.com")
    const created = await authedInject(app, cookie, { method: "POST", url: "/pets", payload: { name: "Aamos", species: "lizard" } })
    const petId = created.json().pet.id

    const response = await authedInject(app, cookie, {
      method: "PATCH",
      url: `/pets/${petId}`,
      payload: { breed: "Parta-agama", age: 3, notes: "Pitää lämpimästä" },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json().pet).toMatchObject({ breed: "Parta-agama", age: "3", notes: "Pitää lämpimästä" })
  })

  it("clears a previously stored breed, age, and notes when explicitly set to null", async () => {
    const { cookie } = await registerUser(app, "pets-patch-clear@example.com")
    const created = await authedInject(app, cookie, {
      method: "POST",
      url: "/pets",
      payload: { name: "Aamos", species: "lizard", breed: "Parta-agama", age: 3, notes: "Pitää lämpimästä" },
    })
    const petId = created.json().pet.id

    const response = await authedInject(app, cookie, {
      method: "PATCH",
      url: `/pets/${petId}`,
      payload: { breed: null, age: null, notes: null },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json().pet).toMatchObject({ breed: null, age: null, notes: null })
  })

  it("leaves breed, age, and notes untouched when they are left out of the request", async () => {
    const { cookie } = await registerUser(app, "pets-patch-leave-untouched@example.com")
    const created = await authedInject(app, cookie, {
      method: "POST",
      url: "/pets",
      payload: { name: "Aamos", species: "lizard", breed: "Parta-agama", age: 3, notes: "Pitää lämpimästä" },
    })
    const petId = created.json().pet.id

    const response = await authedInject(app, cookie, {
      method: "PATCH",
      url: `/pets/${petId}`,
      payload: { name: "Aamos II" },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json().pet).toMatchObject({
      name: "Aamos II",
      breed: "Parta-agama",
      age: "3",
      notes: "Pitää lämpimästä",
    })
  })

  it("rejects a non-owner editor with 403", async () => {
    const { cookie: owner } = await registerUser(app, "pets-patch-owner2@example.com")
    const { cookie: editor, response: editorRegistered } = await registerUser(app, "pets-patch-editor@example.com")
    const editorEmail = editorRegistered.json().user.email as string

    const created = await authedInject(app, owner, { method: "POST", url: "/pets", payload: { name: "Aamos", species: "lizard" } })
    const petId = created.json().pet.id

    await authedInject(app, owner, {
      method: "POST",
      url: `/pets/${petId}/members`,
      payload: { email: editorEmail, role: "editor" },
    })
    await authedInject(app, editor, { method: "POST", url: "/pet-memberships/claim" })

    const response = await authedInject(app, editor, { method: "PATCH", url: `/pets/${petId}`, payload: { name: "Hijack" } })
    expect(response.statusCode).toBe(403)
  })
})

describe("DELETE /pets/:petId", () => {
  it("lets an owner delete the pet", async () => {
    const { cookie } = await registerUser(app, "pets-delete-owner@example.com")
    const created = await authedInject(app, cookie, { method: "POST", url: "/pets", payload: { name: "Aamos", species: "lizard" } })
    const petId = created.json().pet.id

    const response = await authedInject(app, cookie, { method: "DELETE", url: `/pets/${petId}` })
    expect(response.statusCode).toBe(200)

    const followUp = await authedInject(app, cookie, { method: "GET", url: `/pets/${petId}` })
    expect(followUp.statusCode).toBe(404)
  })
})
