import { apiWsUrl } from "./apiClient"

/**
 * Frontend counterpart of server/src/realtime/websocket.ts. One shared socket
 * per tab: components join/leave per-pet rooms (ref-counted, so two listeners
 * on the same pet don't stomp on each other's "leave"), and every "change"
 * message is fanned out to all registered listeners regardless of which room
 * it arrived for — listeners filter by petId/table themselves.
 */

export type RealtimeTable = "entries" | "pets" | "pet_members" | "food_guide"
export type RealtimeChangeMessage = { type: "change"; table: RealtimeTable; petId: string }
export type RealtimeConnectionState = "connecting" | "open" | "closed"

type ChangeListener = (message: RealtimeChangeMessage) => void
type ConnectionListener = (state: RealtimeConnectionState) => void

const MIN_RECONNECT_DELAY_MS = 1000
const MAX_RECONNECT_DELAY_MS = 30000

let socket: WebSocket | null = null
let reconnectTimer: ReturnType<typeof setTimeout> | null = null
let reconnectAttempt = 0
let shouldConnect = false
let connectionState: RealtimeConnectionState = "closed"

const changeListeners = new Set<ChangeListener>()
const connectionListeners = new Set<ConnectionListener>()
const roomRefCounts = new Map<string, number>()

const isBrowserOnline = () => typeof navigator === "undefined" || navigator.onLine

const setConnectionState = (state: RealtimeConnectionState) => {
  connectionState = state
  connectionListeners.forEach((listener) => listener(state))
}

const sendRoomMessage = (type: "join" | "leave", petId: string) => {
  if (socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type, petId }))
  }
}

const rejoinAllRooms = () => {
  for (const petId of roomRefCounts.keys()) sendRoomMessage("join", petId)
}

const clearReconnectTimer = () => {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
}

const scheduleReconnect = () => {
  if (!shouldConnect || reconnectTimer || !isBrowserOnline()) return

  const baseDelay = Math.min(MIN_RECONNECT_DELAY_MS * 2 ** reconnectAttempt, MAX_RECONNECT_DELAY_MS)
  const delay = baseDelay * (0.5 + Math.random() * 0.5) // jitter so multiple tabs don't reconnect in lockstep
  reconnectAttempt += 1

  reconnectTimer = setTimeout(() => {
    reconnectTimer = null
    connect()
  }, delay)
}

const connect = () => {
  if (!shouldConnect || socket || !isBrowserOnline()) return

  setConnectionState("connecting")
  const ws = new WebSocket(apiWsUrl("/realtime"))
  socket = ws

  ws.onopen = () => {
    reconnectAttempt = 0
    setConnectionState("open")
    rejoinAllRooms()
  }

  ws.onmessage = (event) => {
    let message: unknown
    try {
      message = JSON.parse(String(event.data))
    } catch {
      console.warn("[realtime] Ignoring malformed message from the server:", event.data)
      return
    }

    const parsed = message as { type?: string; table?: string; petId?: string; message?: string }
    if (parsed?.type === "change" && typeof parsed.table === "string" && typeof parsed.petId === "string") {
      changeListeners.forEach((listener) => listener(parsed as RealtimeChangeMessage))
      return
    }

    // The server also sends {type: "error", message, petId} when a room join is
    // rejected (e.g. the caller isn't a member of that pet) — surface it instead
    // of leaving a silently-unjoined room to look like it's just not broadcasting.
    if (parsed?.type === "error") {
      console.warn("[realtime] Server rejected a room operation:", parsed.message, parsed.petId)
    }
  }

  // A closed socket always follows an errored one, so guard on identity to avoid
  // scheduling two reconnects for the same failure.
  const handleTermination = () => {
    if (socket !== ws) return
    socket = null
    setConnectionState("closed")
    scheduleReconnect()
  }
  ws.onerror = handleTermination
  ws.onclose = handleTermination
}

const disconnectSocket = () => {
  if (!socket) return
  const ws = socket
  socket = null
  ws.onopen = null
  ws.onmessage = null
  ws.onerror = null
  ws.onclose = null
  ws.close()
}

if (typeof window !== "undefined") {
  window.addEventListener("offline", () => {
    // Closing proactively avoids waiting on a TCP timeout; scheduleReconnect
    // itself is a no-op while offline, so this just goes quiet until "online".
    disconnectSocket()
    setConnectionState("closed")
  })

  window.addEventListener("online", () => {
    if (!shouldConnect) return
    clearReconnectTimer()
    reconnectAttempt = 0
    connect()
  })
}

/** Call once the session is known to be active (e.g. login, or session restored on load). */
export const connectRealtime = () => {
  if (shouldConnect) return
  shouldConnect = true
  reconnectAttempt = 0
  connect()
}

/** Call on logout — drops the socket and forgets all joined rooms. */
export const disconnectRealtime = () => {
  shouldConnect = false
  clearReconnectTimer()
  reconnectAttempt = 0
  roomRefCounts.clear()
  disconnectSocket()
  setConnectionState("closed")
}

/**
 * Joins a pet's room and returns an unsubscribe function. Ref-counted so that
 * e.g. the entries list and the food guide can each join the same pet
 * independently without one's cleanup evicting the other.
 */
export const joinPetRoom = (petId: string): (() => void) => {
  const count = roomRefCounts.get(petId) ?? 0
  roomRefCounts.set(petId, count + 1)
  if (count === 0) sendRoomMessage("join", petId)

  let released = false
  return () => {
    if (released) return
    released = true

    const current = roomRefCounts.get(petId) ?? 0
    if (current <= 1) {
      roomRefCounts.delete(petId)
      sendRoomMessage("leave", petId)
    } else {
      roomRefCounts.set(petId, current - 1)
    }
  }
}

export const onRealtimeChange = (listener: ChangeListener): (() => void) => {
  changeListeners.add(listener)
  return () => changeListeners.delete(listener)
}

export const onRealtimeConnectionChange = (listener: ConnectionListener): (() => void) => {
  connectionListeners.add(listener)
  listener(connectionState)
  return () => connectionListeners.delete(listener)
}
