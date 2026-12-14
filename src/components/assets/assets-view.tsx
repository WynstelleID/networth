"use client"

import Link from "next/link"

import { useMemo, useState } from "react"
import { Plus, TrendingUp } from "lucide-react"
import { AssetForm } from "@/components/assets/asset-form"
import { Money } from "@/components/money"
import { PageHeader } from "@/components/page-header"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { assetSubtitle, assetTitle } from "@/lib/assets"
import { CATEGORIES, CATEGORY_MAP } from "@/lib/categories"
import type { Asset, AssetCategory } from "@/lib/types"
import { cn } from "@/lib/utils"
import { shownValue, valueAsset } from "@/lib/valuation"
import { selectTotals, useAppSelector } from "@/store/hooks"

type DialogState = { mode: "add"; category: AssetCategory } | { mode: "edit"; asset: Asset } | null

export function AssetsView() {
  const items = useAppSelector((s) => s.assets.items)
  const prices = useAppSelector((s) => s.prices)
  const settings = useAppSelector((s) => s.settings)
  const totals = useAppSelector(selectTotals)
  const [filter, setFilter] = useState<AssetCategory | "all">("all")
  const [dialog, setDialog] = useState<DialogState>(null)

  const groups = useMemo(
    () =>
      CATEGORIES.map((c) => ({ meta: c, items: items.filter((a) => a.category === c.id) })).filter(
        (g) => (filter === "all" ? g.items.length > 0 : g.meta.id === filter),
      ),
    [items, filter],
  )
  const present = new Set(items.map((a) => a.category))

  return (
    <div className="space-y-4 md:space-y-6">
      <PageHeader
        eyebrow="Portfolio · Aset"
        title="Assets"
        actions={
          <>
            <Button asChild variant="outline" className="h-11 rounded-xl px-3" aria-label="Investment returns">
              <Link href="/returns">
                <TrendingUp aria-hidden /> <span className="hidden sm:inline">Returns</span>
              </Link>
            </Button>
            <Button
              aria-label="Add asset"
              className="h-11 rounded-xl px-4"
              onClick={() => setDialog({ mode: "add", category: filter === "all" ? "bank" : filter })}
            >
              <Plus aria-hidden /> Add<span className="hidden sm:inline"> asset</span>
            </Button>
          </>
        }
      >
        <Money value={totals.assets} animate className="text-base font-semibold text-foreground" /> across {items.length} holdings
      </PageHeader>

      <div
        className="animate-rise -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0"
        style={{ "--i": 1 } as React.CSSProperties}
        role="toolbar"
        aria-label="Filter by category"
      >
        <Chip active={filter === "all"} onClick={() => setFilter("all")}>
          All
        </Chip>
        {CATEGORIES.map((c) => (
          <Chip key={c.id} active={filter === c.id} onClick={() => setFilter(c.id)} muted={!present.has(c.id)}>
            <span className="size-1.5 rounded-full" style={{ background: c.color }} />
            {c.label}
          </Chip>
        ))}
      </div>

      {items.length === 0 && filter === "all" ? (
        <EmptyState onPick={(category) => setDialog({ mode: "add", category })} />
      ) : (
        <div className={cn("gap-4", groups.length > 1 ? "columns-1 xl:columns-2" : "")}>
          {groups.map(({ meta, items: list }, gi) => (
            <Card
              key={meta.id}
              className="animate-rise mb-4 break-inside-avoid gap-0 py-0"
              style={{ "--i": Math.min(gi + 2, 8) } as React.CSSProperties}
            >
              <div className="flex items-center gap-3 border-b px-4 py-3 md:px-5">
                <span
                  className="flex size-10 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: `color-mix(in oklch, ${meta.color} 18%, transparent)`, color: meta.color }}
                >
                  <meta.icon className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-sm font-semibold">
                    <Link href={`/assets/${meta.id}`} className="rounded-sm hover:underline">
                      {meta.label}
                    </Link>
                  </h2>
                  <p className="truncate text-xs text-muted-foreground">
                    {meta.description} · {list.length}
                  </p>
                </div>
                <div className="text-right">
                  <Money value={totals.byCategory[meta.id] ?? 0} compact className="block text-sm font-semibold" />
                  {totals.assets > 0 && meta.id !== "loan" && (
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {(((totals.byCategory[meta.id] ?? 0) / totals.assets) * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%
                    </span>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-11 rounded-full"
                  aria-label={`Add ${meta.label}`}
                  onClick={() => setDialog({ mode: "add", category: meta.id })}
                >
                  <Plus aria-hidden />
                </Button>
              </div>
              <CardContent className="px-0">
                {list.length === 0 ? (
                  <button
                    className="w-full px-4 py-6 text-center text-sm text-muted-foreground hover:text-foreground"
                    onClick={() => setDialog({ mode: "add", category: meta.id })}
                  >
                    No {meta.label} yet. Add one.
                  </button>
                ) : (
                  <ul className="divide-y">
                    {list.map((a) => {
                      const v = valueAsset(a, prices, settings)
                      const gain = v.cost ? v.value - v.cost : undefined
                      return (
                        <li key={a.id}>
                          <Link
                            href={`/asset?id=${a.id}`}
                            className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-muted/60 active:bg-muted md:px-5"
                          >
                            <div className="min-w-0 flex-1">
                              <p
                                className={cn(
                                  "truncate text-sm font-medium",
                                  (a.category === "idx" || a.category === "us" || a.category === "crypto") && "font-mono",
                                )}
                              >
                                {assetTitle(a)}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">{assetSubtitle(a)}</p>
                            </div>
                            <div className="text-right">
                              <Money value={shownValue(a, v)} className={cn("text-sm font-medium", a.category === "loan" && v.liability > 0 && "text-negative")} />
                              {a.category === "digital" && v.liability > 0 && (
                                <p className="text-xs text-negative">
                                  CC <Money value={-v.liability} />
                                </p>
                              )}
                              {gain !== undefined && gain !== 0 && (
                                <p className={cn("text-xs", gain > 0 ? "text-positive" : "text-negative")}>
                                  <Money value={gain} signed compact />
                                </p>
                              )}
                              {v.priceMissing && (
                                <Badge variant="outline" className="mt-0.5 text-[10px]">
                                  no price
                                </Badge>
                              )}
                            </div>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ResponsiveDialog
        open={dialog !== null}
        onOpenChange={(o) => !o && setDialog(null)}
        title={dialog?.mode === "edit" ? `Edit ${CATEGORY_MAP[dialog.asset.category].label}` : "Add asset"}
      >
        {dialog && (
          <AssetForm
            key={dialog.mode === "edit" ? dialog.asset.id : dialog.category}
            asset={dialog.mode === "edit" ? dialog.asset : undefined}
            defaultCategory={dialog.mode === "add" ? dialog.category : undefined}
            onDone={() => setDialog(null)}
          />
        )}
      </ResponsiveDialog>
    </div>
  )
}

function Chip({
  active,
  muted,
  onClick,
  children,
}: {
  active: boolean
  muted?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors duration-200",
        active ? "border-primary bg-primary text-primary-foreground shadow-md shadow-primary/25" : "border-border bg-card/70 backdrop-blur hover:bg-muted",
        muted && !active && "text-muted-foreground",
      )}
    >
      {children}
    </button>
  )
}

function EmptyState({ onPick }: { onPick: (c: AssetCategory) => void }) {
  return (
    <Card className="animate-rise" style={{ "--i": 2 } as React.CSSProperties}>
      <CardContent className="space-y-5">
        <div>
          <p className="font-display text-2xl">Start with what you hold today</p>
          <p className="text-sm text-muted-foreground">Pick a category. You can add the rest later.</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => onPick(c.id)}
              className="flex flex-col items-start gap-3 rounded-2xl border bg-card/60 p-4 text-left transition-colors duration-200 hover:bg-muted"
            >
              <span
                className="flex size-10 items-center justify-center rounded-xl"
                style={{ background: `color-mix(in oklch, ${c.color} 18%, transparent)`, color: c.color }}
              >
                <c.icon className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block text-sm font-medium">{c.label}</span>
                <span className="block text-xs text-muted-foreground">{c.description}</span>
              </span>
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
