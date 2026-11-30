"use client"

import { Bitcoin, DollarSign, Gem, RefreshCw } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { formatDateTime, formatIDR, formatIDRCompact } from "@/lib/format"
import { goldPricePerGram, usdIdrRate } from "@/lib/valuation"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { fetchPrices } from "@/store/slices/pricesSlice"

/** Live rates every holding is valued against, with refresh and freshness. */
export function PriceBoard({ variant, className }: { variant: "inline" | "strip"; className?: string }) {
  const prices = useAppSelector((s) => s.prices)
  const basis = useAppSelector((s) => s.settings.goldValuation)
  const dispatch = useAppDispatch()
  const loading = prices.status === "loading"

  async function refresh() {
    const res = await dispatch(fetchPrices({ force: true }))
    if (fetchPrices.fulfilled.match(res)) {
      if (res.payload.errors.length) toast.warning(`Partly updated. ${res.payload.errors.join(" · ")}`)
      else toast.success("Prices updated")
    } else if (fetchPrices.rejected.match(res)) toast.error(`Prices not updated. Showing saved rates. ${res.error.message ?? ""}`)
  }

  const items = [
    { label: "Antam", unit: "/g", value: goldPricePerGram("antam", prices, basis), icon: Gem, tone: "text-gold" },
    { label: "UBS", unit: "/g", value: goldPricePerGram("ubs", prices, basis), icon: Gem, tone: "text-gold" },
    { label: "IHSG", unit: "", value: prices.stocks?.["^JKSE"] ?? 0, icon: Gem, tone: "text-primary", index: true },
    { label: "BTC", unit: "", value: prices.crypto.bitcoin?.idr ?? 0, icon: Bitcoin, tone: "text-[#f59e0b]" },
    { label: "USD", unit: "", value: usdIdrRate(prices), icon: DollarSign, tone: "text-positive" },
  ]

  return (
    <div
      className={cn(
        "flex items-center gap-2",
        variant === "strip" && "-mx-4 pr-2 pl-4",
        className,
      )}
    >
      <ul className="flex min-w-0 flex-1 gap-2 overflow-x-auto [scrollbar-width:none]" aria-label="Market prices">
        {items.map((it) => (
          <li
            key={it.label}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card/60 py-1 pr-3 pl-1.5 text-xs"
          >
            <span className={cn("flex size-5 items-center justify-center rounded-full bg-muted", it.tone)}>
              <it.icon className="size-3" aria-hidden />
            </span>
            <span className="label-mono text-muted-foreground">
              {it.label}
              {it.unit}
            </span>
            <span className="font-semibold tabular-nums">
              {it.value ? ("index" in it ? it.value.toLocaleString("id-ID", { maximumFractionDigits: 2 }) : it.label === "BTC" ? formatIDRCompact(it.value) : formatIDR(it.value)) : "-"}
            </span>
          </li>
        ))}
      </ul>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            onClick={refresh}
            disabled={loading}
            aria-label="Refresh prices"
            className="h-9 shrink-0 gap-1.5 rounded-full px-2.5 text-xs text-muted-foreground"
          >
            <RefreshCw className={cn("size-3.5", loading && "animate-spin")} aria-hidden />
            <span className={cn("tabular-nums", variant === "strip" && "hidden")}>
              {prices.lastUpdated ? formatDateTime(prices.lastUpdated) : "Never updated"}
            </span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {prices.error
            ? `Last attempt failed: ${prices.error}`
            : `Updated ${prices.lastUpdated ? formatDateTime(prices.lastUpdated) : "never"}. Auto-refresh runs every 24 hours.`}
        </TooltipContent>
      </Tooltip>
    </div>
  )
}
