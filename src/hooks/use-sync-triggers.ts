import { useEffect } from "react"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { runSync } from "@/store/sync"

const POLL_MS = 2 * 60 * 1000
const MIN_GAP_MS = 15 * 1000

/** Pulls changes from other devices when the app comes back into view, reconnects, or sits open. */
export function useSyncTriggers() {
  const dispatch = useAppDispatch()
  const enabled = useAppSelector((s) => s.app.hydrated && !!s.sync.key)

  useEffect(() => {
    if (!enabled) return
    let last = 0
    const run = (force = false) => {
      if (!force && Date.now() - last < MIN_GAP_MS) return
      last = Date.now()
      void dispatch(runSync())
    }
    const onVisible = () => document.visibilityState === "visible" && run()
    const onOnline = () => run(true)
    document.addEventListener("visibilitychange", onVisible)
    window.addEventListener("online", onOnline)
    const timer = window.setInterval(() => document.visibilityState === "visible" && run(), POLL_MS)
    return () => {
      document.removeEventListener("visibilitychange", onVisible)
      window.removeEventListener("online", onOnline)
      window.clearInterval(timer)
    }
  }, [enabled, dispatch])
}
