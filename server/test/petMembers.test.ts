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

describe("GET /pets/:petId/members", () => {
  it("rejects a non-member with 404", async () => {
    const { cookie: owner } = await registerUser(app, "members-list-owner@example.com")
    const { cookie: stranger } = await registerUser(app, "members-list-stranger@example.com")
    const petId = await createPet(owner)

    const response = await authedInject(app, stranger, { method: "GET", url: `/pets/${petId}/members` })
    expect(response.statusCode).toBe(404)
  })
})

describe("POST /pets/:petId/members", () => {
  it("lets an owner invite a new member", async () => {
    const { cookie: owner } = await registerUser(app, "members-invite-owner@example.com")
    const petId = await createPet(owner)

    const response = await authedInject(app, owner, {
      method: "POST",
      url: `/pets/${petId}/members`,
      payload: { email: "invitee@example.com", role: "viewer" },
    })

    expect(response.statusCode).toBe(201)
    expect(response.json().member).toMatchObject({ email: "invitee@example.com", role: "viewer", userId: null })
  })

  it("rejects a duplicate invite with 409", async () => {
    const { cookie: owner } = await registerUser(app, "members-dup-owner@example.com")
    const petId = await createPet(owner)

    await authedInject(app, owner, {
      method: "POST",
      url: `/pets/${petId}/members`,
      payload: { email: "dup@example.com", role: "viewer" },
    })
    const response = await authedInject(app, owner, {
      method: "POST",
      url: `/pets/${petId}/members`,
      payload: { email: "dup@example.com", role: "editor" },
    })

    expect(response.statusCode).toBe(409)
  })

  it("rejects a non-owner with 403", async () => {
    const { cookie: owner } = await registerUser(app, "members-nonowner-owner@example.com")
    const { cookie: viewer, response: viewerRegistered } = await registerUser(app, "members-nonowner-viewer@example.com")
    const viewerEmail = viewerRegistered.json().user.email as string
    const petId = await createPet(owner)

    await authedInject(app, owner, { method: "POST", url: `/pets/${petId}/members`, payload: { email: viewerEmail, role: "viewer" } })
    await authedInject(app, viewer, { method: "POST", url: "/pet-memberships/claim" })

    const response = await authedInject(app, viewer, {
      method: "POST",
      url: `/pets/${petId}/members`,
      payload: { email: "someone-else@example.com", role: "viewer" },
    })
    expect(response.statusCode).toBe(403)
  })
})

describe("PATCH /pets/:petId/members/:memberId", () => {
  it("keeps at least one accepted owner", async () => {
    const { cookie: owner } = await registerUser(app, "members-invariant-owner@example.com")
    const petId = await createPet(owner)

    const members = await authedInject(app, owner, { method: "GET", url: `/pets/${petId}/members` })
    const ownerMemberId = members.json().members[0].id

    const response = await authedInject(app, owner, {
      method: "PATCH",
      url: `/pets/${petId}/members/${ownerMemberId}`,
      payload: { role: "viewer" },
    })

    expect(response.statusCode).toBe(409)
  })

  it("allows demoting an owner when another accepted owner remains", async () => {
    const { cookie: owner } = await registerUser(app, "members-demote-owner@example.com")
    const { cookie: coOwner, response: coOwnerRegistered } = await registerUser(app, "members-demote-coowner@example.com")
    const coOwnerEmail = coOwnerRegistered.json().user.email as string
    const petId = await createPet(owner)

    await authedInject(app, owner, { method: "POST", url: `/pets/${petId}/members`, payload: { email: coOwnerEmail, role: "owner" } })
    await authedInject(app, coOwner, { method: "POST", url: "/pet-memberships/claim" })

    const members = await authedInject(app, owner, { method: "GET", url: `/pets/${petId}/members` })
    const ownerMemberId = members.json().members.find((m: any) => m.email !== coOwnerEmail).id

    const response = await authedInject(app, owner, {
      method: "PATCH",
      url: `/pets/${petId}/members/${ownerMemberId}`,
      payload: { role: "editor" },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json().member).toMatchObject({ role: "editor" })
  })

  it("never lets two concurrent demotions both pass, leaving zero accepted owners", async () => {
    // A pet with exactly two accepted owners, each demoting the other at the
    // same time. Whichever mutation lands first can also flip the *other*
    // request's own requirePetOwner check (403) rather than the invariant
    // check (409) - both are valid rejections of the same race, so the
    // property under test is "never both 200", not a specific status code.
    const { cookie: owner, response: ownerRegistered } = await registerUser(app, "members-race-owner@example.com")
    const { cookie: coOwner, response: coOwnerRegistered } = await registerUser(app, "members-race-coowner@example.com")
    const ownerEmail = ownerRegistered.json().user.email as string
    const coOwnerEmail = coOwnerRegistered.json().user.email as string
    const petId = await createPet(owner)

    await authedInject(app, owner, { method: "POST", url: `/pets/${petId}/members`, payload: { email: coOwnerEmail, role: "owner" } })
    await authedInject(app, coOwner, { method: "POST", url: "/pet-memberships/claim" })

    const members = await authedInject(app, owner, { method: "GET", url: `/pets/${petId}/members` })
    const ownerMemberId = members.json().members.find((m: any) => m.email === ownerEmail).id
    const coOwnerMemberId = members.json().members.find((m: any) => m.email === coOwnerEmail).id

    const [first, second] = await Promise.all([
      authedInject(app, owner, { method: "PATCH", url: `/pets/${petId}/members/${coOwnerMemberId}`, payload: { role: "editor" } }),
      authedInject(app, coOwner, { method: "PATCH", url: `/pets/${petId}/members/${ownerMemberId}`, payload: { role: "editor" } }),
    ])

    const successes = [first.statusCode, second.statusCode].filter((code) => code === 200)
    expect(successes).toHaveLength(1)
    for (const code of [first.statusCode, second.statusCode]) {
      if (code !== 200) expect([403, 409]).toContain(code)
    }

    const remainingOwners = (await authedInject(app, owner, { method: "GET", url: `/pets/${petId}/members` })).json()
      .members.filter((m: any) => m.role === "owner" && m.acceptedAt)
    expect(remainingOwners.length).toBeGreaterThanOrEqual(1)
  })
})

describe("DELETE /pets/:petId/members/:memberId", () => {
  it("keeps at least one accepted owner", async () => {
    const { cookie: owner } = await registerUser(app, "members-delete-invariant-owner@example.com")
    const petId = await createPet(owner)

    const members = await authedInject(app, owner, { method: "GET", url: `/pets/${petId}/members` })
    const ownerMemberId = members.json().members[0].id

    const response = await authedInject(app, owner, { method: "DELETE", url: `/pets/${petId}/members/${ownerMemberId}` })
    expect(response.statusCode).toBe(409)
  })

  it("lets an owner remove another member", async () => {
    const { cookie: owner } = await registerUser(app, "members-delete-owner@example.com")
    const petId = await createPet(owner)

    const invite = await authedInject(app, owner, {
      method: "POST",
      url: `/pets/${petId}/members`,
      payload: { email: "removable@example.com", role: "viewer" },
    })
    const memberId = invite.json().member.id

    const response = await authedInject(app, owner, { method: "DELETE", url: `/pets/${petId}/members/${memberId}` })
    expect(response.statusCode).toBe(200)

    const members = await authedInject(app, owner, { method: "GET", url: `/pets/${petId}/members` })
    expect(members.json().members.find((m: any) => m.id === memberId)).toBeUndefined()
  })
})
