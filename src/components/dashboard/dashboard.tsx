"use client"

import Link from "next/link"
import { ArrowRight, CreditCard, Layers, Wallet } from "lucide-react"
import { Area, AreaChart } from "recharts"
import { BudgetCard } from "@/components/budgets/budget-card"
import { Allocation } from "@/components/dashboard/allocation"
import { CashFlowCard } from "@/components/dashboard/cash-flow-card"
import { NetWorthChart } from "@/components/dashboard/net-worth-chart"
import { GoalsCard } from "@/components/goals/goals-card"
import { UpcomingCard } from "@/components/recurring/upcoming-card"
import { ZakatSummary } from "@/components/zakat/zakat-view"
import { TopHoldings } from "@/components/dashboard/top-holdings"
import { Delta, Money } from "@/components/money"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ChartContainer } from "@/components/ui/chart"
import { useMediaQuery } from "@/hooks/use-media-query"
import { monthlySummary } from "@/lib/cashflow"
import { addDays, monthKey, todayKey } from "@/lib/format"
import { selectTotals, useAppSelector } from "@/store/hooks"

export function Dashboard() {
  const totals = useAppSelector(selectTotals)
  const snapshots = useAppSelector((s) => s.history.snapshots)
  const transactions = useAppSelector((s) => s.transactions.items)
  const assetCount = useAppSelector((s) => s.assets.items.length)
  const creditLimit = useAppSelector((s) =>
    s.assets.items.reduce((sum, a) => sum + (a.category === "digital" ? (a.creditLimit ?? 0) : 0), 0),
  )
  const hasLoans = useAppSelector((s) => s.assets.items.some((a) => a.category === "loan"))

  const today = todayKey()
  const prev = [...snapshots].reverse().find((s) => s.date < today)
  const change = prev ? totals.netWorth - prev.netWorth : undefined
  const flow = monthlySummary(transactions, monthKey())
  const spark = snapshots.slice(-30)
  const desktop = useMediaQuery("(min-width: 768px)")

  return (
    <div className="grid gap-4 md:gap-5 lg:grid-cols-3">
      <section
        aria-labelledby="nw-label"
        style={{ "--i": 0 } as React.CSSProperties}
        className="glass animate-rise relative overflow-hidden rounded-3xl p-4 sm:p-6 md:p-7 lg:col-span-3"
      >
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-linear-to-br from-[#1e40af]/14 via-transparent to-[#059669]/14" />
        {desktop && spark.length >= 4 && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-6 right-0 w-[46%] [mask-image:linear-gradient(to_right,transparent,black_35%)]"
          >
            <ChartContainer config={{ v: { color: "var(--chart-2)" } }} className="aspect-auto h-full w-full" initialDimension={{ width: 520, height: 260 }}>
              <AreaChart data={spark} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="hero-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-v)" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="var(--color-v)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area dataKey="netWorth" type="monotone" stroke="var(--color-v)" strokeWidth={2} fill="url(#hero-fill)" isAnimationActive={false} />
              </AreaChart>
            </ChartContainer>
          </div>
        )}

        <div className="relative">
          <p id="nw-label" className="label-mono text-muted-foreground">
            Net worth · Kekayaan bersih
          </p>
          <Money
            value={totals.netWorth}
            animate
            className="font-display mt-2 block text-[2.25rem] leading-[1.05] sm:text-5xl md:text-6xl"
          />
          <div className="mt-3 flex min-h-6 flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {change !== undefined ? (
              <>
                <Delta value={change} ratio={prev && prev.netWorth ? change / Math.abs(prev.netWorth) : undefined} />
                <span>since {prev?.date === addDays(today, -1) ? "yesterday" : "last snapshot"}</span>
              </>
            ) : (
              <span>Daily change shows from tomorrow.</span>
            )}
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-2 md:mt-10 md:max-w-xl md:grid-cols-3 md:gap-3">
            <HeroStat icon={Layers} label="Assets" value={totals.assets} note={`${assetCount} holdings`} />
            <HeroStat
              icon={CreditCard}
              label={hasLoans ? "Debt" : "CC debt"}
              value={totals.liabilities ? -totals.liabilities : 0}
              tone={totals.liabilities ? "text-negative" : undefined}
              note={hasLoans ? "Cards + loans" : creditLimit ? "of limit" : "Liabilities"}
              noteValue={!hasLoans && creditLimit ? creditLimit : undefined}
            />
            <HeroStat
              icon={Wallet}
              label="This month"
              value={flow.net}
              signed
              tone={flow.net > 0 ? "text-positive" : flow.net < 0 ? "text-negative" : undefined}
              note="Net cash flow"
              wide
            />
          </dl>
        </div>
      </section>

      {assetCount === 0 && (
        <Card className="animate-rise lg:col-span-3" style={{ "--i": 1 } as React.CSSProperties}>
          <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-display text-xl">Add your first asset</p>
              <p className="text-sm text-muted-foreground">Bank balances, gold, stocks, crypto: everything counts toward net worth.</p>
            </div>
            <Button asChild className="h-11 rounded-xl">
              <Link href="/assets">
                Add assets <ArrowRight aria-hidden />
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="animate-rise lg:col-span-2" style={{ "--i": 1 } as React.CSSProperties}>
        <NetWorthChart />
      </div>
      <div className="animate-rise" style={{ "--i": 2 } as React.CSSProperties}>
        <CashFlowCard />
      </div>
      <div className="animate-rise lg:col-span-2" style={{ "--i": 3 } as React.CSSProperties}>
        <Allocation />
      </div>
      <div className="animate-rise" style={{ "--i": 4 } as React.CSSProperties}>
        <TopHoldings />
      </div>
      <div className="animate-rise lg:col-span-2" style={{ "--i": 5 } as React.CSSProperties}>
        <BudgetCard month={monthKey()} />
      </div>
      <div className="animate-rise" style={{ "--i": 6 } as React.CSSProperties}>
        <UpcomingCard />
      </div>
      <div className="animate-rise lg:col-span-3" style={{ "--i": 7 } as React.CSSProperties}>
        <GoalsCard />
      </div>
      {assetCount > 0 && (
        <div className="animate-rise lg:col-span-3" style={{ "--i": 8 } as React.CSSProperties}>
          <ZakatSummary />
        </div>
      )}
    </div>
  )
}

function HeroStat({
  icon: Icon,
  label,
  value,
  note,
  noteValue,
  tone,
  signed,
  wide,
}: {
  wide?: boolean
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: number
  note: string
  noteValue?: number
  tone?: string
  signed?: boolean
}) {
  return (
    <div
      className={`min-w-0 rounded-2xl border border-border bg-card/70 p-3 backdrop-blur md:p-4 ${wide ? "col-span-2 flex items-center justify-between gap-3 md:col-span-1 md:block" : ""}`}
    >
      <dt className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-muted-foreground md:text-xs">
        <Icon className="size-3.5 shrink-0" aria-hidden />
        <span className="truncate">{label}</span>
      </dt>
      <dd className={`min-w-0 ${wide ? "text-right md:mt-1.5 md:text-left" : "mt-1.5"}`}>
        <Money value={value} compact signed={signed} className={`block truncate text-base font-semibold md:text-xl ${tone ?? ""}`} />
        <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
          {noteValue !== undefined ? (
            <>
              {note} <Money value={noteValue} compact />
            </>
          ) : (
            note
          )}
        </span>
      </dd>
    </div>
  )
}
