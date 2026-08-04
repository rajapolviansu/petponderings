import type { FastifyInstance } from "fastify"
import { isPetMember } from "../lib/petAccess.js"
import { requireAuth } from "../plugins/auth.js"
import { joinRoom, leaveRoom, roomKeyForPet } from "./rooms.js"

type ClientMessage = { type: "join" | "leave"; petId: string }

const parseMessage = (raw: unknown): ClientMessage | null => {
  try {
    const data = JSON.parse(String(raw)) as Partial<ClientMessage>
    if ((data.type === "join" || data.type === "leave") && typeof data.petId === "string") {
      return { type: data.type, petId: data.petId }
    }
  } catch {
    // fall through to null below for malformed payloads
  }
  return null
}

/**
 * Client protocol: send { type: "join" | "leave", petId } to subscribe/
 * unsubscribe from a pet's room. Once joined, the socket receives
 * { type: "change", table, petId } whenever that pet's entries, pets,
 * pet_members or food_guide rows change (see broadcastToPetRoom callers) -
 * mirrors the current Supabase postgres_changes listeners, which likewise
 * carry no row data and just prompt the frontend to refetch.
 */
export const registerRealtimeRoutes = async (app: FastifyInstance) => {
  app.get("/realtime", { websocket: true, preHandler: requireAuth }, (socket, request) => {
    const userId = request.userId!
    const joinedRooms = new Set<string>()

    socket.on("message", (raw) => {
      void (async () => {
        const message = parseMessage(raw)
        if (!message) {
          socket.send(JSON.stringify({ type: "error", message: "Invalid message" }))
          return
        }

        const room = roomKeyForPet(message.petId)

        if (message.type === "leave") {
          leaveRoom(room, socket)
          joinedRooms.delete(room)
          return
        }

        const member = await isPetMember(userId, message.petId)
        if (!member) {
          socket.send(JSON.stringify({ type: "error", message: "Pet not found", petId: message.petId }))
          return
        }

        joinRoom(room, socket)
        joinedRooms.add(room)
        socket.send(JSON.stringify({ type: "joined", petId: message.petId }))
      })()
    })

    socket.on("close", () => {
      for (const room of joinedRooms) leaveRoom(room, socket)
      joinedRooms.clear()
    })
  })
}
