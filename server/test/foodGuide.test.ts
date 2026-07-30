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

describe("GET /pets/:petId/food-guide", () => {
  it("returns null when no guide has been saved yet", async () => {
    const { cookie: owner } = await registerUser(app, "food-guide-empty-owner@example.com")
    const petId = await createPet(owner)

    const response = await authedInject(app, owner, { method: "GET", url: `/pets/${petId}/food-guide` })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ foodGuide: null })
  })

  it("rejects a non-member with 404", async () => {
    const { cookie: owner } = await registerUser(app, "food-guide-owner@example.com")
    const { cookie: stranger } = await registerUser(app, "food-guide-stranger@example.com")
    const petId = await createPet(owner)

    const response = await authedInject(app, stranger, { method: "GET", url: `/pets/${petId}/food-guide` })
    expect(response.statusCode).toBe(404)
  })
})

describe("PUT /pets/:petId/food-guide", () => {
  it("creates then updates the guide, readable by any pet member", async () => {
    const { cookie: owner } = await registerUser(app, "food-guide-upsert-owner@example.com")
    const petId = await createPet(owner)

    const created = await authedInject(app, owner, {
      method: "PUT",
      url: `/pets/${petId}/food-guide`,
      payload: { content: "Syö salaattia", foodLists: { insects: ["cricket"] } },
    })
    expect(created.statusCode).toBe(200)
    expect(created.json().foodGuide).toMatchObject({ petId, content: "Syö salaattia" })

    const updated = await authedInject(app, owner, {
      method: "PUT",
      url: `/pets/${petId}/food-guide`,
      payload: { content: "Syö matoja", foodLists: { insects: ["mealworm"] } },
    })
    expect(updated.statusCode).toBe(200)
    expect(updated.json().foodGuide).toMatchObject({ content: "Syö matoja" })

    const fetched = await authedInject(app, owner, { method: "GET", url: `/pets/${petId}/food-guide` })
    expect(fetched.json().foodGuide).toMatchObject({ content: "Syö matoja", foodLists: { insects: ["mealworm"] } })
  })

  it("rejects a viewer with 403", async () => {
    const { cookie: owner } = await registerUser(app, "food-guide-viewer-owner@example.com")
    const { cookie: viewer, response: viewerRegistered } = await registerUser(app, "food-guide-viewer@example.com")
    const petId = await createPet(owner)

    await authedInject(app, owner, {
      method: "POST",
      url: `/pets/${petId}/members`,
      payload: { email: viewerRegistered.json().user.email, role: "viewer" },
    })
    await authedInject(app, viewer, { method: "POST", url: "/pet-memberships/claim" })

    const response = await authedInject(app, viewer, {
      method: "PUT",
      url: `/pets/${petId}/food-guide`,
      payload: { content: "Hijack" },
    })
    expect(response.statusCode).toBe(403)
  })
})
