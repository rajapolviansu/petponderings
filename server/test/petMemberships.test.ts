import type { FastifyInstance } from "fastify"
import { beforeAll, describe, expect, it } from "vitest"
import { buildApp } from "../src/app.js"
import { authedInject, registerUser } from "./support/client.js"

let app: FastifyInstance

beforeAll(async () => {
  app = await buildApp()
  await app.ready()
})

describe("POST /pet-memberships/claim", () => {
  it("requires authentication", async () => {
    const response = await app.inject({ method: "POST", url: "/pet-memberships/claim" })
    expect(response.statusCode).toBe(401)
  })

  it("attaches a pending email invite to the newly registered account", async () => {
    const { cookie: owner } = await registerUser(app, "claim-owner@example.com")

    const created = await authedInject(app, owner, {
      method: "POST",
      url: "/pets",
      payload: { name: "Aamos", species: "lizard", memberEmails: ["claim-invitee@example.com"] },
    })
    const petId = created.json().pet.id

    const { cookie: invitee } = await registerUser(app, "claim-invitee@example.com")

    const beforeClaim = await authedInject(app, invitee, { method: "GET", url: "/pets" })
    expect(beforeClaim.json().pets).toHaveLength(0)

    const claimResponse = await authedInject(app, invitee, { method: "POST", url: "/pet-memberships/claim" })
    expect(claimResponse.statusCode).toBe(200)

    const afterClaim = await authedInject(app, invitee, { method: "GET", url: "/pets" })
    expect(afterClaim.json().pets).toHaveLength(1)
    expect(afterClaim.json().pets[0].id).toBe(petId)

    const members = await authedInject(app, owner, { method: "GET", url: `/pets/${petId}/members` })
    const inviteeMember = members.json().members.find((m: any) => m.email === "claim-invitee@example.com")
    expect(inviteeMember).toMatchObject({ role: "owner" })
    expect(inviteeMember.userId).not.toBeNull()
    expect(inviteeMember.acceptedAt).not.toBeNull()
  })

  it("is a no-op when there is nothing to claim", async () => {
    const { cookie } = await registerUser(app, "claim-nothing@example.com")
    const response = await authedInject(app, cookie, { method: "POST", url: "/pet-memberships/claim" })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ ok: true })
  })
})
