"use client"

import Link from "next/link"
import { useState } from "react"
import { ChevronLeft, ChevronRight, Plus } from "lucide-react"
import { AssetForm } from "@/components/assets/asset-form"
import { ValueChart } from "@/components/assets/value-chart"
import { Money } from "@/components/money"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { assetSubtitle, assetTitle } from "@/lib/assets"
import { CATEGORY_MAP } from "@/lib/categories"
import { formatPercent } from "@/lib/format"
import type { AssetCategory } from "@/lib/types"
import { shownValue, valueAsset } from "@/lib/valuation"
import { selectTotals, useAppSelector } from "@/store/hooks"

export function CategoryView({ category }: { category: AssetCategory }) {
  const meta = CATEGORY_MAP[category]
  const items = useAppSelector((s) => s.assets.items)
  const prices = useAppSelector((s) => s.prices)
  const settings = useAppSelector((s) => s.settings)
  const snapshots = useAppSelector((s) => s.history.snapshots)
  const { assets: total } = useAppSelector(selectTotals)
  const [adding, setAdding] = useState(false)

  const list = items
    .filter((a) => a.category === category)
    .map((a) => ({ a, v: shownValue(a, valueAsset(a, prices, settings)) }))
    .sort((x, y) => Math.abs(y.v) - Math.abs(x.v))
  const sum = list.reduce((s, x) => s + x.v, 0)
  const ids = list.map((x) => x.a.id)
  const points = snapshots
    .filter((s) => s.byAsset && ids.some((id) => s.byAsset![id] !== undefined))
    .map((s) => ({ date: s.date, value: ids.reduce((t, id) => t + (s.byAsset![id] ?? 0), 0) }))

  return (
    <div className="space-y-4 md:space-y-6">
      <div>
        <Link href="/assets" className="-ml-2 inline-flex h-11 items-center gap-1 rounded-lg px-2 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4" aria-hidden /> Assets
        </Link>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display truncate text-[1.75rem] leading-tight md:text-4xl">{meta.label}</h1>
            <p className="text-sm text-muted-foreground">{meta.description}</p>
          </div>
          <Button className="h-11 shrink-0 rounded-xl" onClick={() => setAdding(true)} aria-label={`Add ${meta.label}`}>
            <Plus aria-hidden /> Add
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="space-y-4">
          <div>
            <p className="text-xs text-muted-foreground">
              {category === "loan" ? "Still owed" : "Total"} · {total ? formatPercent(Math.abs(sum) / total) : "0%"} of your assets
            </p>
            <Money value={sum} className="font-display block text-3xl md:text-4xl" />
          </div>
          <ValueChart points={points} empty="The chart fills in as the app records this category's value each day." />
        </CardContent>
      </Card>

      <Card className="gap-0 py-0">
        <CardHeader className="border-b py-3">
          <CardTitle>Holdings</CardTitle>
        </CardHeader>
        {list.length === 0 ? (
          <CardContent className="py-6 text-sm text-muted-foreground">Nothing here yet. Add your first {meta.label.toLowerCase()}.</CardContent>
        ) : (
          <ul className="divide-y">
            {list.map(({ a, v }) => (
              <li key={a.id}>
                <Link href={`/asset?id=${a.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60 active:bg-muted md:px-5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{assetTitle(a)}</p>
                    <p className="truncate text-xs text-muted-foreground">{assetSubtitle(a)}</p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full" style={{ width: `${sum ? (v / sum) * 100 : 0}%`, background: meta.color }} />
                    </div>
                  </div>
                  <div className="text-right">
                    <Money value={v} className="block text-sm font-semibold" />
                    <span className="text-xs text-muted-foreground tabular-nums">{sum ? formatPercent(v / sum) : "-"}</span>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ResponsiveDialog open={adding} onOpenChange={setAdding} title={`Add ${meta.label}`}>
        {adding && <AssetForm defaultCategory={category} onDone={() => setAdding(false)} />}
      </ResponsiveDialog>
    </div>
  )
}
