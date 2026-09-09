import { useEffect, useState } from "react"
import { getTimeFormat, setTimeFormat, subscribeTimeFormat, TimeFormat } from "./timeFormat"

export function useTimeFormat() {
  const [timeFormat, setTimeFormatState] = useState<TimeFormat>(() => getTimeFormat())

  useEffect(() => subscribeTimeFormat(() => setTimeFormatState(getTimeFormat())), [])

  return { timeFormat, setTimeFormat }
}
