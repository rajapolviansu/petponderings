import type { FastifyInstance } from "fastify"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import WebSocket from "ws"
import { buildApp } from "../src/app.js"
import { authedInject, registerUser } from "./support/client.js"

let app: FastifyInstance
let wsBaseUrl: string

beforeAll(async () => {
  app = await buildApp()
  const address = await app.listen({ port: 0, host: "127.0.0.1" })
  wsBaseUrl = address.replace("http://", "ws://")
})

afterAll(async () => {
  await app.close()
})

const createPet = async (cookie: string) => {
  const created = await authedInject(app, cookie, { method: "POST", url: "/pets", payload: { name: "Aamos", species: "lizard" } })
  return created.json().pet.id as string
}

const connect = (cookie: string) =>
  new Promise<WebSocket>((resolve, reject) => {
    const socket = new WebSocket(`${wsBaseUrl}/realtime`, { headers: { cookie: `pp_session=${cookie}` } })
    socket.once("open", () => resolve(socket))
    socket.once("error", reject)
  })

const nextMessage = (socket: WebSocket) =>
  new Promise<Record<string, unknown>>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("timed out waiting for a message")), 2000)
    socket.once("message", (raw) => {
      clearTimeout(timeout)
      resolve(JSON.parse(raw.toString()))
    })
  })

describe("GET /realtime", () => {
  it("rejects an unauthenticated connection with 401 during the handshake", async () => {
    const statusCode = await new Promise<number | undefined>((resolve, reject) => {
      const socket = new WebSocket(`${wsBaseUrl}/realtime`)
      socket.once("unexpected-response", (_req, res) => resolve(res.statusCode))
      socket.once("open", () => reject(new Error("connection should not have opened")))
    })

    expect(statusCode).toBe(401)
  })

  it("rejects joining a pet the caller isn't a member of", async () => {
    const { cookie: owner } = await registerUser(app, "realtime-join-owner@example.com")
    const { cookie: stranger } = await registerUser(app, "realtime-join-stranger@example.com")
    const petId = await createPet(owner)

    const socket = await connect(stranger)
    socket.send(JSON.stringify({ type: "join", petId }))
    const message = await nextMessage(socket)

    expect(message).toMatchObject({ type: "error", petId })
    socket.close()
  })

  it("broadcasts an entries change to joined room members", async () => {
    const { cookie: owner } = await registerUser(app, "realtime-entries-owner@example.com")
    const petId = await createPet(owner)

    const socket = await connect(owner)
    socket.send(JSON.stringify({ type: "join", petId }))
    await expect(nextMessage(socket)).resolves.toMatchObject({ type: "joined", petId })

    const changePromise = nextMessage(socket)
    await authedInject(app, owner, { method: "POST", url: `/pets/${petId}/entries`, payload: { date: "2026-07-01" } })

    await expect(changePromise).resolves.toMatchObject({ type: "change", table: "entries", petId })
    socket.close()
  })

  it("broadcasts a food_guide change to joined room members", async () => {
    const { cookie: owner } = await registerUser(app, "realtime-food-guide-owner@example.com")
    const petId = await createPet(owner)

    const socket = await connect(owner)
    socket.send(JSON.stringify({ type: "join", petId }))
    await expect(nextMessage(socket)).resolves.toMatchObject({ type: "joined", petId })

    const changePromise = nextMessage(socket)
    await authedInject(app, owner, {
      method: "PUT",
      url: `/pets/${petId}/food-guide`,
      payload: { content: "Salaattia", foodLists: {} },
    })

    await expect(changePromise).resolves.toMatchObject({ type: "change", table: "food_guide", petId })
    socket.close()
  })

  it("broadcasts a pet_members change to joined room members", async () => {
    const { cookie: owner } = await registerUser(app, "realtime-members-owner@example.com")
    const petId = await createPet(owner)

    const socket = await connect(owner)
    socket.send(JSON.stringify({ type: "join", petId }))
    await expect(nextMessage(socket)).resolves.toMatchObject({ type: "joined", petId })

    const changePromise = nextMessage(socket)
    await authedInject(app, owner, {
      method: "POST",
      url: `/pets/${petId}/members`,
      payload: { email: "realtime-invitee@example.com", role: "viewer" },
    })

    await expect(changePromise).resolves.toMatchObject({ type: "change", table: "pet_members", petId })
    socket.close()
  })

  it("stops receiving events for a room after leaving it", async () => {
    const { cookie: owner } = await registerUser(app, "realtime-leave-owner@example.com")
    const petId = await createPet(owner)

    const socket = await connect(owner)
    socket.send(JSON.stringify({ type: "join", petId }))
    await expect(nextMessage(socket)).resolves.toMatchObject({ type: "joined", petId })

    socket.send(JSON.stringify({ type: "leave", petId }))
    // Give the server a moment to process the leave message before triggering a change.
    await new Promise((resolve) => setTimeout(resolve, 50))

    await authedInject(app, owner, { method: "POST", url: `/pets/${petId}/entries`, payload: { date: "2026-07-01" } })

    await expect(nextMessage(socket)).rejects.toThrow("timed out waiting for a message")
    socket.close()
  })
})
