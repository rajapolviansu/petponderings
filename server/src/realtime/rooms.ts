import type { WebSocket } from "ws"

export type RealtimeTable = "entries" | "pets" | "pet_members" | "food_guide"

const rooms = new Map<string, Set<WebSocket>>()

export const roomKeyForPet = (petId: string) => `pet:${petId}`

export const joinRoom = (room: string, socket: WebSocket) => {
  let members = rooms.get(room)
  if (!members) {
    members = new Set()
    rooms.set(room, members)
  }
  members.add(socket)
}

export const leaveRoom = (room: string, socket: WebSocket) => {
  const members = rooms.get(room)
  if (!members) return
  members.delete(socket)
  if (members.size === 0) rooms.delete(room)
}

export const broadcastToPetRoom = (petId: string, table: RealtimeTable) => {
  const members = rooms.get(roomKeyForPet(petId))
  if (!members || members.size === 0) return

  const payload = JSON.stringify({ type: "change", table, petId })
  for (const socket of members) {
    if (socket.readyState === socket.OPEN) socket.send(payload)
  }
}
