"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import { ChevronLeft, Pencil } from "lucide-react"
import { AssetForm } from "@/components/assets/asset-form"
import { ValueChart, type Point } from "@/components/assets/value-chart"
import { Money } from "@/components/money"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { assetSubtitle, assetTitle } from "@/lib/assets"
import { CATEGORY_MAP } from "@/lib/categories"
import { addDays, formatDate, formatPercent, todayKey } from "@/lib/format"
import type { Asset } from "@/lib/types"
import { realizedGain } from "@/lib/returns"
import { usdIdrRate, valueAsset } from "@/lib/valuation"
import { selectTotals, useAppSelector } from "@/store/hooks"

const RANGES = [
  { id: "1mo", label: "1M", days: 30 },
  { id: "3mo", label: "3M", days: 90 },
  { id: "1y", label: "1Y", days: 365 },
] as const

/** Where a market price history exists, and how many of the asset's units it applies to. */
function marketSource(a: Asset) {
  if (a.category === "idx") return { url: `kind=stock&symbol=${a.ticker.toUpperCase()}.JK`, units: a.lots * 100, usd: false }
  if (a.category === "us") return { url: `kind=stock&symbol=${a.ticker.toUpperCase()}`, units: a.shares, usd: true }
  if (a.category === "crypto") return { url: `kind=crypto&id=${a.coinId}`, units: a.amount, usd: false }
  return null
}

export function HoldingView() {
  const id = useSearchParams().get("id") ?? ""
  const asset = useAppSelector((s) => s.assets.items.find((a) => a.id === id))
  const prices = useAppSelector((s) => s.prices)
  const settings = useAppSelector((s) => s.settings)
  const snapshots = useAppSelector((s) => s.history.snapshots)
  const transactions = useAppSelector((s) => s.transactions.items)
  const { assets: total } = useAppSelector(selectTotals)
  const [range, setRange] = useState<(typeof RANGES)[number]["id"]>("3mo")
  const [editing, setEditing] = useState(false)
  const [market, setMarket] = useState<{ key: string; points: Point[] | null; error?: string }>({ key: "", points: null })

  const source = asset ? marketSource(asset) : null
  const rate = usdIdrRate(prices)
  const marketKey = source ? `${source.url}&range=${range}` : ""
  useEffect(() => {
    if (!marketKey) return
    let live = true
    fetch(`/api/history?${marketKey}`)
      .then((r) => r.json())
      .then((j: { points?: { date: string; price: number }[]; error?: string }) => {
        if (live) setMarket({ key: marketKey, points: j.points?.map((p) => ({ date: p.date, value: p.price })) ?? [], error: j.error })
      })
      .catch(() => live && setMarket({ key: marketKey, points: [], error: "History unavailable" }))
    return () => {
      live = false
    }
  }, [marketKey])

  const recorded = useMemo(() => {
    const days = RANGES.find((r) => r.id === range)!.days
    const from = addDays(todayKey(), -days)
    return snapshots.filter((s) => s.date >= from && s.byAsset?.[id] !== undefined).map((s) => ({ date: s.date, value: s.byAsset![id] }))
  }, [snapshots, id, range])

  if (!asset)
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="font-medium">This asset doesn&apos;t exist anymore</p>
          <Button asChild variant="outline" className="mt-4 h-11 rounded-xl">
            <Link href="/assets">Back to assets</Link>
          </Button>
        </CardContent>
      </Card>
    )

  const meta = CATEGORY_MAP[asset.category]
  const v = valueAsset(asset, prices, settings)
  const gain = v.cost ? v.value - v.cost : undefined
  const loading = !!source && market.key !== marketKey
  const marketPoints = (market.key === marketKey ? market.points : null)?.map((p) => ({ date: p.date, value: p.value * source!.units * (source!.usd ? rate : 1) })) ?? []
  const realized = transactions.reduce((s, t) => s + (t.accountId === id ? (realizedGain(t) ?? 0) : 0), 0)
  const dividends = transactions.reduce((s, t) => s + (t.type === "income" && t.holdingId === id ? t.amount : 0), 0)
  const related = transactions
    .filter((t) => t.accountId === id || t.toAccountId === id || t.holdingId === id)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
    .slice(0, 20)

  return (
    <div className="space-y-4 md:space-y-6">
      <div>
        <Link href={`/assets/${asset.category}`} className="-ml-2 inline-flex h-11 items-center gap-1 rounded-lg px-2 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4" aria-hidden /> {meta.label}
        </Link>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display truncate text-[1.75rem] leading-tight md:text-4xl">{assetTitle(asset)}</h1>
            <p className="truncate text-sm text-muted-foreground">{assetSubtitle(asset)}</p>
          </div>
          <Button variant="outline" className="h-11 shrink-0 rounded-xl" onClick={() => setEditing(true)}>
            <Pencil aria-hidden /> Edit
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="space-y-4">
          <div>
            <p className="text-xs text-muted-foreground">{asset.category === "loan" ? "Still owed" : "Value now"}</p>
            <Money value={v.value - v.liability} className="font-display block text-3xl md:text-4xl" />
            {gain !== undefined && (
              <p className={`mt-1 text-sm font-medium ${gain < 0 ? "text-negative" : "text-positive"}`}>
                <Money value={gain} signed /> ({gain >= 0 ? "+" : ""}
                {formatPercent(gain / v.cost!)}) vs. what you paid
              </p>
            )}
          </div>
          <Tabs value={range} onValueChange={(r) => setRange(r as typeof range)}>
            <TabsList className="h-10">
              {RANGES.map((r) => (
                <TabsTrigger key={r.id} value={r.id}>
                  {r.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          {source ? (
            loading ? (
              <div className="h-52 animate-pulse rounded-2xl bg-muted" aria-label="Loading price history" />
            ) : (
              <>
                <ValueChart points={marketPoints} empty={market.error ? `Price history unavailable: ${market.error}` : "No price history for this ticker."} />
                <p className="text-xs text-muted-foreground">Your current holding valued at past market prices{source.usd ? ", converted at today's USD rate" : ""}.</p>
              </>
            )
          ) : (
            <ValueChart points={recorded} empty="The chart fills in as the app records this asset's value each day." />
          )}
        </CardContent>
      </Card>

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-4">
        {asset.category === "loan" ? (
          <>
            {asset.principal ? <Fact label="Paid off" value={formatPercent(Math.max(0, 1 - asset.outstanding / asset.principal))} /> : null}
            {asset.monthlyPayment ? <Fact label="Monthly payment" value={<Money value={asset.monthlyPayment} compact />} /> : null}
          </>
        ) : (
          <Fact label="Share of assets" value={total ? formatPercent(v.value / total) : "-"} />
        )}
        <Fact label="Category" value={meta.label} />
        {v.cost ? <Fact label="Cost" value={<Money value={v.cost} compact />} /> : null}
        {realized ? <Fact label="Realized gain" value={<Money value={realized} signed compact className={realized < 0 ? "text-negative" : "text-positive"} />} /> : null}
        {dividends ? <Fact label="Dividends" value={<Money value={dividends} compact className="text-positive" />} /> : null}
        {asset.category === "digital" && v.liability ? (
          <Fact label="Credit card used" value={<Money value={-v.liability} compact className="text-negative" />} />
        ) : null}
      </dl>

      <Card>
        <CardHeader>
          <CardTitle>Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {related.length === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">No transactions touch this asset yet.</p>
          ) : (
            <ul className="divide-y">
              {related.map((t) => {
                const incoming = t.toAccountId === id ? t.amount : t.type === "income" ? t.amount : -(t.amount + (t.type === "transfer" ? (t.fee ?? 0) : 0))
                return (
                  <li key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{t.category}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {formatDate(t.date, { day: "numeric", month: "short", year: "numeric" })}
                        {t.notes ? ` · ${t.notes}` : ""}
                      </p>
                    </div>
                    <Money value={incoming} signed className={`font-medium ${incoming < 0 ? "text-negative" : ""}`} />
                  </li>
                )
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <ResponsiveDialog open={editing} onOpenChange={setEditing} title={`Edit ${meta.label}`}>
        {editing && <AssetForm asset={asset} onDone={() => setEditing(false)} />}
      </ResponsiveDialog>
    </div>
  )
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Card size="sm">
      <CardContent>
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="mt-1 truncate text-sm font-semibold">{value}</dd>
      </CardContent>
    </Card>
  )
}
