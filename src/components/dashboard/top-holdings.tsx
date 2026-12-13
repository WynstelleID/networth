"use client"

import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { Money } from "@/components/money"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { assetTitle } from "@/lib/assets"
import { CATEGORY_MAP } from "@/lib/categories"
import { formatPercent } from "@/lib/format"
import { valueAsset } from "@/lib/valuation"
import { selectTotals, useAppSelector } from "@/store/hooks"

export function TopHoldings() {
  const items = useAppSelector((s) => s.assets.items)
  const prices = useAppSelector((s) => s.prices)
  const settings = useAppSelector((s) => s.settings)
  const { assets: total } = useAppSelector(selectTotals)
  const top = items
    .map((a) => ({ a, v: valueAsset(a, prices, settings).value }))
    .filter((x) => x.v > 0)
    .sort((x, y) => y.v - x.v)
    .slice(0, 5)

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Top holdings</CardTitle>
        <CardAction>
          <Link
            href="/assets"
            className="-my-2 -mr-2 inline-flex h-11 items-center gap-0.5 rounded-lg px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            All assets <ChevronRight className="size-3.5" aria-hidden />
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent>
        {top.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Your largest holdings will appear here.</p>
        ) : (
          <ol className="space-y-1">
            {top.map(({ a, v }) => {
              const meta = CATEGORY_MAP[a.category]
              return (
                <li key={a.id} className="flex items-center gap-3 rounded-xl py-2">
                  <span
                    className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                    style={{ background: `color-mix(in oklch, ${meta.color} 18%, transparent)`, color: meta.color }}
                  >
                    <meta.icon className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{assetTitle(a)}</p>
                    <p className="truncate text-xs text-muted-foreground">{meta.label}</p>
                  </div>
                  <div className="text-right">
                    <Money value={v} compact className="block text-sm font-semibold" />
                    <span className="text-[11px] text-muted-foreground tabular-nums">{total ? formatPercent(v / total) : "—"}</span>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  )
}
