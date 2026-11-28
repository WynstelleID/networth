"use client"

import Link from "next/link"
import { ArrowDownLeft, ArrowUpRight, ChevronRight } from "lucide-react"
import { Money } from "@/components/money"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { monthlySummary } from "@/lib/cashflow"
import { formatMonth, monthKey } from "@/lib/format"
import { useAppSelector } from "@/store/hooks"

export function CashFlowCard() {
  const transactions = useAppSelector((s) => s.transactions.items)
  const month = monthKey()
  const flow = monthlySummary(transactions, month)
  const max = Math.max(flow.income, flow.expense, 1)
  const rate = flow.income > 0 ? Math.round((flow.net / flow.income) * 100) : null

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="capitalize">{formatMonth(month)}</CardTitle>
        <CardAction>
          <Link
            href="/transactions"
            className="-my-2 -mr-2 inline-flex h-11 items-center gap-0.5 rounded-lg px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Cash flow <ChevronRight className="size-3.5" aria-hidden />
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <FlowBar label="Income" icon={ArrowDownLeft} value={flow.income} ratio={flow.income / max} tone="bg-positive" text="text-positive" />
        <FlowBar label="Expenses" icon={ArrowUpRight} value={-flow.expense} ratio={flow.expense / max} tone="bg-negative" text="text-negative" />
        <div className="mt-auto rounded-2xl border border-border bg-muted/50 p-4">
          <p className="label-mono text-muted-foreground">Net cash flow</p>
          <Money
            value={flow.net}
            signed
            animate
            className={`font-display mt-1 block text-3xl ${flow.net >= 0 ? "text-positive" : "text-negative"}`}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            {rate === null ? "No income recorded this month." : `Saving ${Math.max(0, rate)}% of income.`}
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

function FlowBar({
  label,
  icon: Icon,
  value,
  ratio,
  tone,
  text,
}: {
  label: string
  icon: React.ComponentType<{ className?: string }>
  value: number
  ratio: number
  tone: string
  text: string
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <Icon className={`size-3.5 ${text}`} aria-hidden />
          {label}
        </span>
        <Money value={value} signed className="font-semibold" />
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="presentation">
        <div className={`h-full rounded-full ${tone} transition-[width] duration-500`} style={{ width: `${Math.max(ratio * 100, value ? 2 : 0)}%` }} />
      </div>
    </div>
  )
}
