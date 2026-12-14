"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ChevronLeft, ChevronRight, Download, Plus, Scale, ScanText } from "lucide-react"
import { BudgetCard } from "@/components/budgets/budget-card"
import { UpcomingCard } from "@/components/recurring/upcoming-card"
import { Money } from "@/components/money"
import { PageHeader } from "@/components/page-header"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { TransactionForm } from "@/components/transactions/transaction-form"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { assetTitle, holdingUnit } from "@/lib/assets"
import { monthlySummary, shiftMonth } from "@/lib/cashflow"
import { downloadText, transactionsCsv } from "@/lib/csv"
import { realizedGain } from "@/lib/returns"
import { formatDate, formatMonth, formatNumber, monthKey } from "@/lib/format"
import type { Asset, Transaction, TransactionType } from "@/lib/types"
import { cn } from "@/lib/utils"
import { useAppSelector } from "@/store/hooks"

type DialogState = { mode: "add"; type: TransactionType } | { mode: "edit"; tx: Transaction } | null

export function TransactionsView() {
  const items = useAppSelector((s) => s.transactions.items)
  const assets = useAppSelector((s) => s.assets.items)
  const [month, setMonth] = useState(() => monthKey())
  const [filter, setFilter] = useState<"all" | TransactionType>("all")
  const [dialog, setDialog] = useState<DialogState>(null)

  const summary = useMemo(() => monthlySummary(items, month), [items, month])
  const list = useMemo(
    () =>
      items
        .filter((t) => t.date.startsWith(month) && (filter === "all" || t.type === filter))
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt),
    [items, month, filter],
  )
  const byDate = useMemo(() => {
    const m = new Map<string, Transaction[]>()
    for (const t of list) m.set(t.date, [...(m.get(t.date) ?? []), t])
    return [...m.entries()]
  }, [list])
  const accountName = (id?: string) => {
    const a = id ? assets.find((x) => x.id === id) : undefined
    return a ? assetTitle(a as Asset) : undefined
  }
  /** "BCA → Bank Jago" for transfers (CC marks a credit card), the account otherwise. */
  const route = (t: Transaction) => {
    const name = (id?: string, field?: string) => {
      const n = accountName(id)
      if (!n) return n
      if (field === "credit") return assets.find((x) => x.id === id)?.category === "loan" ? n : `${n} CC`
      const a = field === "holding" ? assets.find((x) => x.id === id) : undefined
      const unit = a ? holdingUnit(a as Asset) : null
      return unit && t.qty ? `${n} ${formatNumber(t.qty)} ${unit}` : n
    }
    if (t.type === "transfer") return `${name(t.accountId, t.accountField) ?? "?"} → ${name(t.toAccountId, t.toAccountField) ?? "?"}`
    if (t.holdingId) return [accountName(t.holdingId) ?? "?", name(t.accountId, t.accountField)].filter(Boolean).join(" → ")
    return name(t.accountId, t.accountField)
  }
  const isCurrent = month === monthKey()

  return (
    <div className="space-y-4 md:space-y-6">
      <PageHeader
        eyebrow="Arus kas"
        title="Cash flow"
        actions={
          <>
            <Button asChild variant="outline" className="h-11 rounded-xl px-3" aria-label="Record from receipt">
              <Link href="/capture">
                <ScanText aria-hidden /> <span className="hidden sm:inline">From receipt</span>
              </Link>
            </Button>
            <Button
              variant="outline"
              className="h-11 rounded-xl px-3"
              aria-label={`Export ${formatMonth(month)} as CSV`}
              disabled={!list.length}
              onClick={() => downloadText(`networth-${month}.csv`, transactionsCsv(items.filter((t) => t.date.startsWith(month)), assets as Asset[]))}
            >
              <Download aria-hidden />
            </Button>
            <Button variant="outline" onClick={() => setDialog({ mode: "add", type: "income" })} className="hidden h-11 rounded-xl px-4 sm:inline-flex">
              <ArrowDownLeft aria-hidden /> Income
            </Button>
            <Button aria-label="Add expense" onClick={() => setDialog({ mode: "add", type: "expense" })} className="h-11 rounded-xl px-4">
              <Plus aria-hidden /> <span className="sm:hidden">Add</span>
              <span className="hidden sm:inline">Expense</span>
            </Button>
          </>
        }
      >
        <div className="-ml-3 flex items-center gap-1" role="group" aria-label="Month">
          <Button variant="ghost" size="icon" className="size-11 rounded-full" aria-label="Previous month" onClick={() => setMonth((m) => shiftMonth(m, -1))}>
            <ChevronLeft aria-hidden />
          </Button>
          <span className="min-w-32 text-center text-sm font-medium text-foreground capitalize" aria-live="polite">
            {formatMonth(month)}
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="size-11 rounded-full"
            aria-label="Next month"
            disabled={isCurrent}
            onClick={() => setMonth((m) => shiftMonth(m, 1))}
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </PageHeader>

      <div className="animate-rise grid grid-cols-3 gap-2 sm:gap-4" style={{ "--i": 1 } as React.CSSProperties}>
        <SummaryCard label="Income" icon={ArrowDownLeft} value={summary.income} tone="positive" />
        <SummaryCard label="Expenses" icon={ArrowUpRight} value={summary.expense} tone="negative" />
        <SummaryCard label="Net" icon={Scale} value={summary.net} tone={summary.net >= 0 ? "positive" : "negative"} signed />
      </div>

      <div className="animate-rise grid gap-4 lg:grid-cols-3" style={{ "--i": 2 } as React.CSSProperties}>
        <BudgetCard month={month} className={isCurrent ? "lg:col-span-2" : "lg:col-span-3"} />
        {isCurrent && <UpcomingCard />}
      </div>

      <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)} className="animate-rise" style={{ "--i": 2 } as React.CSSProperties}>
        <TabsList className="h-10 w-full sm:w-fit">
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="income">Pemasukan</TabsTrigger>
          <TabsTrigger value="expense">Pengeluaran</TabsTrigger>
          <TabsTrigger value="transfer">Transfer</TabsTrigger>
        </TabsList>
      </Tabs>

      {list.length === 0 ? (
        <Card className="animate-rise" style={{ "--i": 3 } as React.CSSProperties}>
          <CardContent className="py-8 text-center">
            <p className="font-medium">No transactions in {formatMonth(month)}</p>
            <p className="mt-1 text-sm text-muted-foreground">Record income or an expense to see this month&apos;s cash flow.</p>
            <Button className="mt-4" variant="outline" onClick={() => setDialog({ mode: "add", type: "expense" })}>
              <Plus /> Record a transaction
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Mobile: grouped list */}
          <div className="animate-rise space-y-4 md:hidden" style={{ "--i": 3 } as React.CSSProperties}>
            {byDate.map(([date, txs]) => (
              <div key={date}>
                <p className="label-mono mb-2 px-1 text-muted-foreground">
                  {formatDate(date, { weekday: "short", day: "numeric", month: "short" })}
                </p>
                <Card className="gap-0 py-0">
                  <ul className="divide-y">
                    {txs.map((t) => (
                      <li key={t.id}>
                        <button
                          className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-muted/60 active:bg-muted"
                          onClick={() => setDialog({ mode: "edit", tx: t })}
                        >
                          <TypeIcon type={t.type} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{t.category}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {[route(t), t.notes].filter(Boolean).join(" · ") || "—"}
                            </p>
                          </div>
                          <TxAmount t={t} className="text-sm" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>
            ))}
          </div>

          {/* Desktop: table */}
          <Card className="animate-rise hidden py-0 md:flex" style={{ "--i": 3 } as React.CSSProperties}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Date</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead className="pr-4 text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((t) => (
                  <TableRow
                    key={t.id}
                    tabIndex={0}
                    className="h-14 cursor-pointer focus-visible:bg-muted focus-visible:outline-none"
                    onClick={() => setDialog({ mode: "edit", tx: t })}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setDialog({ mode: "edit", tx: t }))}
                  >
                    <TableCell className="pl-4 text-muted-foreground tabular-nums">{formatDate(t.date, { day: "2-digit", month: "short" })}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <TypeIcon type={t.type} small />
                        {t.category}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {route(t) ?? "—"}
                    </TableCell>
                    <TableCell className="max-w-56 truncate text-muted-foreground">{t.notes ?? ""}</TableCell>
                    <TableCell className="pr-4 text-right">
                      <TxAmount t={t} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </>
      )}

      <ResponsiveDialog
        open={dialog !== null}
        onOpenChange={(o) => !o && setDialog(null)}
        title={dialog?.mode === "edit" ? "Edit transaction" : "New transaction"}
      >
        {dialog && (
          <TransactionForm
            key={dialog.mode === "edit" ? dialog.tx.id : dialog.type}
            tx={dialog.mode === "edit" ? dialog.tx : undefined}
            defaultType={dialog.mode === "add" ? dialog.type : undefined}
            onDone={() => setDialog(null)}
          />
        )}
      </ResponsiveDialog>
    </div>
  )
}

function SummaryCard({
  label,
  icon: Icon,
  value,
  tone,
  signed,
}: {
  label: string
  icon: React.ComponentType<{ className?: string }>
  value: number
  tone: "positive" | "negative"
  signed?: boolean
}) {
  return (
    <Card size="sm">
      <CardContent className="space-y-2">
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <span
            className={cn(
              "flex size-6 items-center justify-center rounded-full",
              tone === "positive" ? "bg-positive/12 text-positive" : "bg-negative/12 text-negative",
            )}
          >
            <Icon className="size-3.5" aria-hidden />
          </span>
          {label}
        </p>
        <Money
          value={value}
          compact
          animate
          signed={signed}
          className={cn("block text-base font-semibold sm:text-2xl", tone === "positive" ? "text-positive" : "text-negative")}
        />
      </CardContent>
    </Card>
  )
}

/** Transfers aren't gains or losses: shown unsigned and neutral, with the fee (the only real cost) noted. */
function TxAmount({ t, className }: { t: Transaction; className?: string }) {
  const gain = realizedGain(t)
  if (t.type === "transfer")
    return (
      <span className={cn("text-right", className)}>
        <Money value={t.amount} className="block font-medium" />
        {gain !== undefined && (
          <span className={cn("block text-[11px]", gain < 0 ? "text-negative" : "text-positive")}>
            {gain < 0 ? "loss" : "gain"} <Money value={gain} signed />
          </span>
        )}
        {!!t.fee && (
          <span className="block text-[11px] text-negative">
            fee <Money value={-t.fee} />
          </span>
        )}
      </span>
    )
  return (
    <Money
      value={t.type === "income" ? t.amount : -t.amount}
      signed
      className={cn("font-medium", className, t.type === "income" && "text-positive")}
    />
  )
}

function TypeIcon({ type, small }: { type: TransactionType; small?: boolean }) {
  const Icon = type === "income" ? ArrowDownLeft : type === "transfer" ? ArrowLeftRight : ArrowUpRight
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full",
        small ? "size-7" : "size-10",
        type === "income" && "bg-positive/12 text-positive",
        type === "expense" && "bg-negative/10 text-negative",
        type === "transfer" && "bg-primary/10 text-primary dark:bg-white/10 dark:text-foreground",
      )}
    >
      <Icon className={small ? "size-3.5" : "size-4"} />
    </span>
  )
}
