import { useEffect, useRef } from "react"
import { joinPetRoom, onRealtimeChange, RealtimeTable } from "../realtimeClient"

/**
 * Joins petId's room for as long as the component is mounted and calls
 * onChange whenever one of `tables` changes for that pet. A no-op while
 * petId is null/undefined (e.g. no pet selected yet).
 *
 * onChange is read through a ref so callers can pass a fresh closure every
 * render without re-joining the room each time — only a change in petId or
 * in the set of watched tables does that.
 */
export function useRealtimeChange(petId: string | null | undefined, tables: RealtimeTable[], onChange: () => void) {
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  const tablesKey = tables.join(",")

  useEffect(() => {
    if (!petId) return

    const watchedTables = tablesKey.split(",")
    const leaveRoom = joinPetRoom(petId)
    const unsubscribe = onRealtimeChange((message) => {
      if (message.petId === petId && watchedTables.includes(message.table)) {
        onChangeRef.current()
      }
    })

    return () => {
      unsubscribe()
      leaveRoom()
    }
  }, [petId, tablesKey])
}
