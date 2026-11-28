"use client"

import { useMemo, useState } from "react"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatDate, formatIDR, formatIDRCompact, MASK, parseDateKey, todayKey } from "@/lib/format"
import type { Snapshot } from "@/lib/types"
import { useAppSelector } from "@/store/hooks"

type Range = "daily" | "weekly" | "monthly" | "all"

const config = {
  netWorth: { label: "Net worth", color: "var(--chart-1)" },
} satisfies ChartConfig

/** Keeps the last snapshot of each bucket so a week or month shows its closing value. */
function bucketLast(snaps: Snapshot[], keyOf: (s: Snapshot) => string) {
  const m = new Map<string, Snapshot>()
  for (const s of snaps) m.set(keyOf(s), s)
  return [...m.values()]
}

function weekKey(date: string) {
  const d = parseDateKey(date)
  const day = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - day)
  return todayKey(d)
}

export function NetWorthChart() {
  const snapshots = useAppSelector((s) => s.history.snapshots)
  const hidden = useAppSelector((s) => s.settings.hideBalances)
  const [range, setRange] = useState<Range>("daily")

  const data = useMemo(() => {
    if (range === "daily") {
      const cutoff = new Date()
      cutoff.setDate(cutoff.getDate() - 30)
      return snapshots.filter((s) => s.date >= todayKey(cutoff))
    }
    if (range === "weekly") return bucketLast(snapshots, (s) => weekKey(s.date)).slice(-26)
    if (range === "monthly") return bucketLast(snapshots, (s) => s.date.slice(0, 7))
    return snapshots
  }, [snapshots, range])

  const first = data[0]?.netWorth ?? 0
  const last = data.at(-1)?.netWorth ?? 0
  const change = last - first

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Trend</CardTitle>
        <CardDescription className="tabular-nums">
          {data.length >= 4 ? (
            hidden ? (
              MASK
            ) : (
              <span className={change >= 0 ? "text-positive" : "text-negative"}>
                {change >= 0 ? "+" : ""}
                {formatIDRCompact(change)}
                {first > 0 && ` (${((change / first) * 100).toLocaleString("id-ID", { maximumFractionDigits: 2 })}%)`}
              </span>
            )
          ) : (
            "One snapshot is saved per day"
          )}
        </CardDescription>
        <CardAction className="hidden sm:block">
          <Tabs value={range} onValueChange={(v) => setRange(v as Range)}>
            <TabsList className="h-9" aria-label="Chart range">
              <TabsTrigger value="daily" className="min-w-10 px-2.5 text-xs">
                30D
              </TabsTrigger>
              <TabsTrigger value="weekly" className="min-w-10 px-2.5 text-xs">
                Wk
              </TabsTrigger>
              <TabsTrigger value="monthly" className="min-w-10 px-2.5 text-xs">
                Mo
              </TabsTrigger>
              <TabsTrigger value="all" className="min-w-10 px-2.5 text-xs">
                All
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3">
        <Tabs value={range} onValueChange={(v) => setRange(v as Range)} className="sm:hidden">
          <TabsList className="h-10 w-full" aria-label="Chart range">
            <TabsTrigger value="daily">30D</TabsTrigger>
            <TabsTrigger value="weekly">Weekly</TabsTrigger>
            <TabsTrigger value="monthly">Monthly</TabsTrigger>
            <TabsTrigger value="all">All</TabsTrigger>
          </TabsList>
        </Tabs>
        {data.length < 4 ? (
          <div className="flex h-56 flex-col items-center justify-center gap-1 rounded-2xl border border-dashed text-center">
            <p className="text-sm font-medium">
              {snapshots.length ? `${snapshots.length} of 4 days recorded` : "No history yet"}
            </p>
            <p className="max-w-64 text-xs text-muted-foreground">
              {snapshots.length
                ? "Each day you open the app, it saves that day's net worth. The trend line appears after 4 days."
                : "Add an asset and today's net worth is saved as the first point."}
            </p>
          </div>
        ) : (
          <>
          <p className="sr-only">
            {hidden ? "Amounts hidden." : `Net worth moved from ${formatIDR(first)} on ${formatDate(data[0].date)} to ${formatIDR(last)} on ${formatDate(data.at(-1)!.date)}.`}
          </p>
          <ChartContainer config={config} className="aspect-auto h-56 w-full md:h-64">
            <AreaChart data={data} margin={{ left: -4, right: 4, top: 8, bottom: 0 }}>
              <defs>
                <linearGradient id="nw-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-netWorth)" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="var(--color-netWorth)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={24}
                tickFormatter={(v: string) =>
                  formatDate(v, range === "monthly" ? { month: "short", year: "2-digit" } : { day: "numeric", month: "short" })
                }
              />
              <YAxis
                hide={hidden}
                width={44}
                tickLine={false}
                axisLine={false}
                domain={["auto", "auto"]}
                tickFormatter={(v: number) => formatIDRCompact(v).replace("Rp", "").trim()}
              />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    indicator="line"
                    labelFormatter={(_, p) => formatDate(String(p?.[0]?.payload?.date ?? ""))}
                    formatter={(value) => (
                      <div className="flex w-full justify-between gap-4">
                        <span className="text-muted-foreground">Net worth</span>
                        <span className="font-medium tabular-nums">{hidden ? MASK : formatIDR(Number(value))}</span>
                      </div>
                    )}
                  />
                }
              />
              <Area
                dataKey="netWorth"
                type="monotone"
                stroke="var(--color-netWorth)"
                strokeWidth={2}
                fill="url(#nw-fill)"
                dot={false}
                activeDot={{ r: 3 }}
              />
            </AreaChart>
          </ChartContainer>
          </>
        )}
      </CardContent>
    </Card>
  )
}
