"use client"

import { useState } from "react"
import { Pencil, Target } from "lucide-react"
import { toast } from "sonner"
import { AmountInput } from "@/components/form-fields"
import { Money } from "@/components/money"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { spendingByCategory } from "@/lib/cashflow"
import { EXPENSE_CATEGORIES } from "@/lib/categories"
import { formatPercent } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { setBudgets } from "@/store/slices/settingsSlice"

/** Bar color: on track, close (80%+), over. */
export const budgetTone = (ratio: number) => (ratio >= 1 ? "bg-negative" : ratio >= 0.8 ? "bg-amber-500" : "bg-positive")

export function BudgetCard({ month, className }: { month: string; className?: string }) {
  const budgets = useAppSelector((s) => s.settings.budgets)
  const transactions = useAppSelector((s) => s.transactions.items)
  const [editing, setEditing] = useState(false)
  const spent = spendingByCategory(transactions, month)
  const rows = Object.entries(budgets)
    .map(([category, limit]) => ({ category, limit, spent: spent[category] ?? 0 }))
    .sort((a, b) => b.spent / b.limit - a.spent / a.limit)
  const totalLimit = rows.reduce((s, r) => s + r.limit, 0)
  const totalSpent = rows.reduce((s, r) => s + r.spent, 0)
  const over = rows.filter((r) => r.spent > r.limit).length

  return (
    <Card className={cn("h-full", className)}>
      <CardHeader>
        <CardTitle>Budgets</CardTitle>
        <CardDescription>
          {rows.length === 0
            ? "Set a monthly limit per category to see how much is left."
            : over
              ? `${over} ${over === 1 ? "category is" : "categories are"} over budget.`
              : `${formatPercent(totalLimit ? totalSpent / totalLimit : 0, 0)} of the monthly budget used.`}
        </CardDescription>
        <CardAction>
          <Button variant="ghost" size="sm" className="-my-2 -mr-2 h-11 rounded-lg text-xs text-muted-foreground" onClick={() => setEditing(true)}>
            <Pencil className="size-3.5" aria-hidden /> {rows.length ? "Edit" : "Set"}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <Button variant="outline" className="h-11 w-full rounded-xl" onClick={() => setEditing(true)}>
            <Target aria-hidden /> Set budgets
          </Button>
        ) : (
          <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {rows.map((r) => {
              const ratio = r.spent / r.limit
              const left = r.limit - r.spent
              return (
                <li key={r.category}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-medium">{r.category}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      <Money value={r.spent} compact /> / <Money value={r.limit} compact />
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted" role="presentation">
                    <div className={cn("h-full rounded-full transition-[width] duration-500", budgetTone(ratio))} style={{ width: `${Math.min(ratio, 1) * 100}%` }} />
                  </div>
                  <p className={cn("mt-1 text-[11px]", left < 0 ? "text-negative" : "text-muted-foreground")}>
                    {left < 0 ? (
                      <>
                        Over by <Money value={-left} compact />
                      </>
                    ) : (
                      <>
                        <Money value={left} compact /> left
                      </>
                    )}
                  </p>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>

      <ResponsiveDialog open={editing} onOpenChange={setEditing} title="Monthly budgets" description="Leave a category empty for no limit.">
        {editing && <BudgetForm onDone={() => setEditing(false)} />}
      </ResponsiveDialog>
    </Card>
  )
}

function BudgetForm({ onDone }: { onDone: () => void }) {
  const dispatch = useAppDispatch()
  const budgets = useAppSelector((s) => s.settings.budgets)
  const [draft, setDraft] = useState<Record<string, number | undefined>>(budgets)
  // Categories that only exist in older data stay editable.
  const categories = [...new Set([...EXPENSE_CATEGORIES, ...Object.keys(budgets)])]

  function submit(e: React.FormEvent) {
    e.preventDefault()
    dispatch(setBudgets(Object.fromEntries(Object.entries(draft).filter((x): x is [string, number] => !!x[1]))))
    toast.success("Budgets saved")
    onDone()
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="grid grid-cols-2 gap-3">
        {categories.map((c) => (
          <AmountInput key={c} label={c} value={draft[c]} onChange={(v) => setDraft((d) => ({ ...d, [c]: v }))} />
        ))}
      </div>
      <Button type="submit" className="h-11">
        Save budgets
      </Button>
    </form>
  )
}
