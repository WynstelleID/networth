"use client"

import { useEffect, useRef, useState } from "react"
import { RefreshCw } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { fetchPrices } from "@/store/slices/pricesSlice"
import { runSync } from "@/store/sync"

const TRIGGER = 72
const MAX = 110

/**
 * Pull down from the top of the page to refresh prices (and sync, when it's on).
 * Home-screen web apps on iPhone have no built-in pull-to-refresh, so it's done here with touch events.
 */
export function PullToRefresh() {
  const dispatch = useAppDispatch()
  const syncOn = useAppSelector((s) => !!s.sync.key)
  const [pull, setPull] = useState(0)
  const [busy, setBusy] = useState(false)
  const start = useRef<number | null>(null)
  const pullRef = useRef(0)

  useEffect(() => {
    const blocked = (el: EventTarget | null) =>
      el instanceof Element && !!el.closest("[role=dialog],[data-vaul-drawer],[data-radix-popper-content-wrapper],[data-slot=select-content]")
    const onStart = (e: TouchEvent) => {
      start.current = window.scrollY <= 0 && !busy && !blocked(e.target) ? e.touches[0].clientY : null
    }
    const onMove = (e: TouchEvent) => {
      if (start.current === null) return
      const dy = e.touches[0].clientY - start.current
      if (dy <= 0 || window.scrollY > 0) return void ((pullRef.current = 0), setPull(0))
      pullRef.current = Math.min(MAX, dy * 0.5)
      setPull(pullRef.current)
    }
    const onEnd = async () => {
      const go = pullRef.current >= TRIGGER
      start.current = null
      pullRef.current = 0
      setPull(0)
      if (!go) return
      setBusy(true)
      try {
        await Promise.all([dispatch(fetchPrices({ force: true })), syncOn ? dispatch(runSync()) : null])
        toast.success(syncOn ? "Prices refreshed and synced" : "Prices refreshed")
      } finally {
        setBusy(false)
      }
    }
    window.addEventListener("touchstart", onStart, { passive: true })
    window.addEventListener("touchmove", onMove, { passive: true })
    window.addEventListener("touchend", onEnd)
    window.addEventListener("touchcancel", onEnd)
    return () => {
      window.removeEventListener("touchstart", onStart)
      window.removeEventListener("touchmove", onMove)
      window.removeEventListener("touchend", onEnd)
      window.removeEventListener("touchcancel", onEnd)
    }
  }, [dispatch, syncOn, busy])

  const shown = busy ? TRIGGER : pull
  if (!shown) return null
  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-40 flex justify-center md:hidden"
      style={{ top: `calc(env(safe-area-inset-top) + 56px + ${shown * 0.6}px)` }}
      role="status"
      aria-live="polite"
    >
      <span
        className={cn(
          "flex size-10 items-center justify-center rounded-full border bg-card text-muted-foreground shadow-lg",
          (busy || pull >= TRIGGER) && "text-primary",
        )}
        style={{ opacity: Math.min(1, shown / 40) }}
      >
        <RefreshCw className={cn("size-5", busy && "animate-spin")} style={busy ? undefined : { transform: `rotate(${pull * 3}deg)` }} aria-hidden />
        <span className="sr-only">{busy ? "Refreshing" : pull >= TRIGGER ? "Release to refresh" : "Pull to refresh"}</span>
      </span>
    </div>
  )
}
