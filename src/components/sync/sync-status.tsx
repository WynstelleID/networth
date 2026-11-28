"use client"

import Link from "next/link"
import { Cloud, CloudAlert, CloudOff, RefreshCw } from "lucide-react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { formatDateTime } from "@/lib/format"
import { useAppSelector } from "@/store/hooks"

export function syncLabel(s: { status: string; lastSyncedAt: number | null; error: string | null }) {
  if (s.status === "syncing") return "Syncing…"
  if (s.status === "offline") return s.error ?? "Offline"
  if (s.status === "error") return s.error ?? "Sync failed"
  return s.lastSyncedAt ? `Synced ${formatDateTime(s.lastSyncedAt)}` : "Not synced yet"
}

/** Header indicator. Hidden when sync is off. */
export function SyncStatus() {
  const sync = useAppSelector((s) => s.sync)
  const hydrated = useAppSelector((s) => s.app.hydrated)
  if (!hydrated || !sync.key) return null
  const Icon =
    sync.status === "syncing" ? RefreshCw : sync.status === "offline" ? CloudOff : sync.status === "error" ? CloudAlert : Cloud
  const label = syncLabel(sync)
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          href="/settings#sync"
          aria-label={label}
          className={cn(
            "flex size-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground md:size-10",
            sync.status === "error" && "text-negative",
          )}
        >
          <Icon className={cn("size-4", sync.status === "syncing" && "animate-spin")} aria-hidden />
        </Link>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
