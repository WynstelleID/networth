"use client"

import Link from "next/link"
import { useState } from "react"
import { ChevronLeft, ChevronRight, Info } from "lucide-react"
import { Money } from "@/components/money"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { assetTitle, INVESTMENT_CATEGORIES } from "@/lib/assets"
import { CATEGORY_MAP } from "@/lib/categories"
import { todayKey } from "@/lib/format"
import { yearlyReturns } from "@/lib/returns"
import { cn } from "@/lib/utils"
import { valueAsset } from "@/lib/valuation"
import { useAppSelector } from "@/store/hooks"

const tone = (v: number) => (v > 0 ? "text-positive" : v < 0 ? "text-negative" : undefined)

export function ReturnsView() {
  const transactions = useAppSelector((s) => s.transactions.items)
  const assets = useAppSelector((s) => s.assets.items)
  const prices = useAppSelector((s) => s.prices)
  const settings = useAppSelector((s) => s.settings)
  const thisYear = todayKey().slice(0, 4)
  const [year, setYear] = useState(thisYear)
  const r = yearlyReturns(transactions, year)

  const unrealized = assets
    .filter((a) => (INVESTMENT_CATEGORIES as readonly string[]).includes(a.category))
    .reduce((s, a) => {
      const v = valueAsset(a, prices, settings)
      return v.cost ? s + v.value - v.cost : s
    }, 0)

  return (
    <div className="space-y-4 md:space-y-6">
      <PageHeader eyebrow="Imbal hasil" title="Investment returns">
        <div className="-ml-3 flex items-center gap-1" role="group" aria-label="Year">
          <Button variant="ghost" size="icon" className="size-11 rounded-full" aria-label="Previous year" onClick={() => setYear(String(Number(year) - 1))}>
            <ChevronLeft aria-hidden />
          </Button>
          <span className="min-w-16 text-center text-sm font-medium text-foreground" aria-live="polite">
            {year}
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="size-11 rounded-full"
            aria-label="Next year"
            disabled={year === thisYear}
            onClick={() => setYear(String(Number(year) + 1))}
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </PageHeader>

      <div className="animate-rise grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-4" style={{ "--i": 1 } as React.CSSProperties}>
        <Stat label="Realized gains" value={r.realized} />
        <Stat label="Dividends" value={r.dividends} />
        <Stat label={`Total ${year}`} value={r.total} />
        <Stat label="Unrealized now" value={unrealized} />
      </div>

      <Card className="animate-rise" style={{ "--i": 2 } as React.CSSProperties}>
        <CardHeader>
          <CardTitle>By investment</CardTitle>
          <CardDescription>Sales and dividends recorded in {year}.</CardDescription>
        </CardHeader>
        <CardContent>
          {r.rows.length === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">
              Nothing yet. Record a sale as a transfer from an investment, or income in the &quot;Dividen&quot; category linked to one.
            </p>
          ) : (
            <ul className="divide-y">
              {r.rows.map((row) => {
                const a = assets.find((x) => x.id === row.id)
                const Row = a ? Link : "div"
                return (
                  <li key={row.id}>
                    <Row href={a ? `/asset?id=${a.id}` : ""} className="flex min-h-14 items-center gap-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{a ? assetTitle(a) : "Deleted asset"}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {[a && CATEGORY_MAP[a.category].label, row.realized ? "sold" : null, row.dividends ? "dividends" : null].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <div className="text-right text-xs text-muted-foreground">
                        <Money value={row.realized + row.dividends} signed className={cn("block text-sm font-semibold", tone(row.realized + row.dividends))} />
                        {row.realized !== 0 && row.dividends !== 0 && (
                          <>
                            <Money value={row.realized} signed compact /> + <Money value={row.dividends} compact />
                          </>
                        )}
                      </div>
                    </Row>
                  </li>
                )
              })}
            </ul>
          )}
          <p className="mt-3 flex gap-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>
              Realized gain is the amount received minus the average cost of what was sold. US stocks use the USD rate at the time the sale was recorded.
              {r.unknownSales > 0 &&
                ` ${r.unknownSales} sale${r.unknownSales === 1 ? " has" : "s have"} no known cost (crypto, gold without a buy price, or recorded earlier) and ${r.unknownSales === 1 ? "isn't" : "aren't"} counted.`}
            </span>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card size="sm">
      <CardContent>
        <p className="text-xs text-muted-foreground">{label}</p>
        <Money value={value} signed compact className={cn("mt-1 block text-base font-semibold sm:text-2xl", tone(value))} />
      </CardContent>
    </Card>
  )
}
