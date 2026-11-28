"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Money } from "@/components/money"
import { CATEGORIES } from "@/lib/categories"
import { formatPercent } from "@/lib/format"
import { selectTotals, useAppSelector } from "@/store/hooks"

/**
 * Up to 10 asset classes: a 100% stacked bar beats a donut here (donuts stop being readable past ~6 slices).
 * Every segment is also listed with its label, share, and value, so color is never the only cue.
 */
export function Allocation() {
  const totals = useAppSelector(selectTotals)
  const rows = CATEGORIES.map((c) => ({ ...c, value: totals.byCategory[c.id] ?? 0 }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value)
  const sum = rows.reduce((s, r) => s + r.value, 0)
  const lead = rows[0]

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Allocation</CardTitle>
        <CardDescription>
          {lead ? `${lead.label} is your largest class at ${formatPercent(lead.value / sum)}.` : "How your wealth is spread across asset classes."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Add assets to see your allocation.</p>
        ) : (
          <>
            <div className="flex h-4 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Allocation by asset class">
              {rows.map((r) => (
                <div
                  key={r.id}
                  className="h-full first:rounded-l-full last:rounded-r-full transition-[flex-grow] duration-500"
                  style={{ flexGrow: r.value / sum, flexBasis: 0, minWidth: 3, background: r.color }}
                  title={`${r.label} ${formatPercent(r.value / sum)}`}
                />
              ))}
            </div>
            <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
              {rows.map((r) => (
                <li key={r.id} className="flex items-center gap-3 border-b border-border/60 py-2.5 last:border-0 sm:[&:nth-last-child(2):nth-child(odd)]:border-0">
                  <span
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg"
                    style={{ background: `color-mix(in oklch, ${r.color} 18%, transparent)`, color: r.color }}
                  >
                    <r.icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{r.label}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{formatPercent(r.value / sum)}</span>
                  </span>
                  <Money value={r.value} compact className="text-sm font-semibold" />
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  )
}
