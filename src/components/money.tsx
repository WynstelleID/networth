"use client"

import { TrendingDown, TrendingUp, Minus } from "lucide-react"
import { useCountUp } from "@/hooks/use-count-up"
import { cn } from "@/lib/utils"
import { formatIDR, formatIDRCompact, formatUSD, MASK } from "@/lib/format"
import { useAppSelector } from "@/store/hooks"

export function Money({
  value,
  compact,
  currency = "IDR",
  signed,
  animate,
  className,
}: {
  value: number
  compact?: boolean
  currency?: "IDR" | "USD"
  signed?: boolean
  animate?: boolean
  className?: string
}) {
  const hidden = useAppSelector((s) => s.settings.hideBalances)
  const animated = useCountUp(value)
  const v = animate ? animated : value
  const fmt = currency === "USD" ? formatUSD : compact ? formatIDRCompact : formatIDR
  const text = hidden ? MASK : `${signed && value > 0 ? "+" : ""}${fmt(v)}`
  return (
    <span className={cn("tabular-nums", className)} aria-label={hidden ? "Hidden amount" : undefined}>
      {text}
    </span>
  )
}

/** Change chip: arrow icon + sign + color, so direction never depends on color alone. */
export function Delta({ value, ratio, className }: { value: number; ratio?: number; className?: string }) {
  const hidden = useAppSelector((s) => s.settings.hideBalances)
  const up = value > 0
  const down = value < 0
  const Icon = up ? TrendingUp : down ? TrendingDown : Minus
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
        up && "bg-positive/12 text-positive",
        down && "bg-negative/12 text-negative",
        !up && !down && "bg-muted text-muted-foreground",
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {hidden ? MASK : `${up ? "+" : ""}${formatIDRCompact(value)}`}
      {ratio !== undefined && Number.isFinite(ratio) && (
        <span className="opacity-80">
          {ratio > 0 ? "+" : ""}
          {(ratio * 100).toLocaleString("id-ID", { maximumFractionDigits: 2 })}%
        </span>
      )}
    </span>
  )
}
