"use client"

import { useState } from "react"
import { Flag, Plus } from "lucide-react"
import { toast } from "sonner"
import { AmountInput, DecimalInput, Field, TextInput, toNum } from "@/components/form-fields"
import { Money } from "@/components/money"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { assetTitle } from "@/lib/assets"
import { averageMonthly } from "@/lib/cashflow"
import { CATEGORY_MAP } from "@/lib/categories"
import { formatDate, formatIDR, formatPercent, monthKey, todayKey, uid } from "@/lib/format"
import { goalProgress } from "@/lib/goals"
import type { Goal } from "@/lib/types"
import { cn } from "@/lib/utils"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { removeGoal, upsertGoal } from "@/store/slices/goalsSlice"

function useAverage() {
  const transactions = useAppSelector((s) => s.transactions.items)
  return averageMonthly(transactions, monthKey())
}

const etaText = (months: number | null) =>
  months === null ? "No surplus yet to reach it" : months === 0 ? "Reached" : months < 12 ? `~${months} mo at your pace` : `~${(months / 12).toLocaleString("id-ID", { maximumFractionDigits: 1 })} yr at your pace`

export function GoalsCard({ className }: { className?: string }) {
  const goals = useAppSelector((s) => s.goals.items)
  const assets = useAppSelector((s) => s.assets.items)
  const prices = useAppSelector((s) => s.prices)
  const settings = useAppSelector((s) => s.settings)
  const avg = useAverage()
  const [dialog, setDialog] = useState<Goal | "new" | null>(null)
  const today = todayKey()

  return (
    <Card className={cn("h-full", className)}>
      <CardHeader>
        <CardTitle>Goals</CardTitle>
        <CardDescription>
          {goals.length
            ? avg.net > 0
              ? `Saving about ${formatIDR(avg.net)} a month on average.`
              : "Spending matches or exceeds income lately, so there's no ETA."
            : "Emergency fund, house down payment, Hajj: link assets and track progress."}
        </CardDescription>
        <CardAction>
          <Button variant="ghost" size="sm" className="-my-2 -mr-2 h-11 rounded-lg text-xs text-muted-foreground" onClick={() => setDialog("new")}>
            <Plus className="size-3.5" aria-hidden /> Add
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {goals.length === 0 ? (
          <Button variant="outline" className="h-11 w-full rounded-xl" onClick={() => setDialog("new")}>
            <Flag aria-hidden /> Add a goal
          </Button>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {goals.map((g) => {
              const p = goalProgress(g, assets, prices, settings, avg, today)
              return (
                <li key={g.id}>
                  <button className="w-full rounded-2xl border bg-card/60 p-4 text-left transition-colors hover:bg-muted" onClick={() => setDialog(g)}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm font-medium">{g.name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{formatPercent(p.ratio, 0)}</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="presentation">
                      <div className={cn("h-full rounded-full transition-[width] duration-500", p.ratio >= 1 ? "bg-positive" : "bg-primary")} style={{ width: `${p.ratio * 100}%` }} />
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      <Money value={p.saved} compact /> of <Money value={p.target} compact />
                      {g.months ? ` · ${g.months}× monthly spending` : ""}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {p.perMonth ? (
                        <>
                          <Money value={p.perMonth} compact />
                          /mo to hit {formatDate(g.targetDate!, { month: "short", year: "numeric" })}
                        </>
                      ) : (
                        etaText(p.etaMonths)
                      )}
                    </p>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>

      <ResponsiveDialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)} title={dialog === "new" ? "New goal" : "Edit goal"}>
        {dialog && <GoalForm key={dialog === "new" ? "new" : dialog.id} goal={dialog === "new" ? undefined : dialog} onDone={() => setDialog(null)} />}
      </ResponsiveDialog>
    </Card>
  )
}

function GoalForm({ goal, onDone }: { goal?: Goal; onDone: () => void }) {
  const dispatch = useAppDispatch()
  const assets = useAppSelector((s) => s.assets.items).filter((a) => a.category !== "loan")
  const avg = useAverage()
  const [name, setName] = useState(goal?.name ?? "")
  const [kind, setKind] = useState<"amount" | "emergency">(goal?.months ? "emergency" : "amount")
  const [target, setTarget] = useState(goal?.target)
  const [months, setMonths] = useState(String(goal?.months ?? 6))
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? "")
  const [assetIds, setAssetIds] = useState<string[]>(goal?.assetIds ?? [])
  const [confirmDelete, setConfirmDelete] = useState(false)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const emergency = kind === "emergency"
    if (emergency && !(toNum(months) > 0)) return void toast.error("Enter how many months of spending to keep.")
    if (!emergency && !target) return void toast.error("Enter the target amount.")
    dispatch(
      upsertGoal({
        id: goal?.id ?? uid(),
        name: name.trim() || (emergency ? "Dana darurat" : "Goal"),
        ...(emergency ? { months: toNum(months) } : { target }),
        assetIds,
        targetDate: targetDate || undefined,
        createdAt: goal?.createdAt ?? 0,
        updatedAt: goal?.updatedAt ?? 0,
      }),
    )
    toast.success(goal ? "Goal saved" : "Goal added")
    onDone()
  }

  function remove() {
    if (!goal) return
    if (!confirmDelete) return setConfirmDelete(true)
    dispatch(removeGoal(goal.id))
    toast.success("Goal deleted")
    onDone()
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <Tabs value={kind} onValueChange={(v) => setKind(v as typeof kind)}>
        <TabsList className="h-11 w-full">
          <TabsTrigger value="amount">Target amount</TabsTrigger>
          <TabsTrigger value="emergency">Emergency fund</TabsTrigger>
        </TabsList>
      </Tabs>
      <TextInput label="Name" value={name} onChange={setName} placeholder={kind === "emergency" ? "Dana darurat" : "DP rumah"} />
      {kind === "emergency" ? (
        <DecimalInput
          label="Months of spending"
          value={months}
          onChange={setMonths}
          suffix="mo"
          hint={
            avg.expense
              ? `Target ${formatIDR(toNum(months) * avg.expense)}: ${formatIDR(avg.expense)} average monthly spending${avg.months ? ` over ${avg.months} month${avg.months === 1 ? "" : "s"}` : " this month"}.`
              : "Record some expenses first; the target follows your average monthly spending."
          }
        />
      ) : (
        <AmountInput label="Target" value={target} onChange={setTarget} />
      )}
      <Field label="Target date (optional)">
        <Input
          type="date"
          value={targetDate}
          min={todayKey()}
          onChange={(e) => setTargetDate(e.target.value)}
          className="h-11 w-full min-w-0 appearance-none text-base md:text-sm [&::-webkit-date-and-time-value]:text-left"
        />
      </Field>
      <Field label="Counts toward it" hint="The current value of these assets is what you've saved.">
        {assets.length === 0 ? (
          <p className="text-sm text-muted-foreground">No assets yet. Add some in Assets.</p>
        ) : (
          <ul className="max-h-56 divide-y overflow-y-auto rounded-lg border">
            {assets.map((a) => (
              <li key={a.id}>
                <label className="flex min-h-11 items-center gap-3 px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={assetIds.includes(a.id)}
                    onChange={(e) => setAssetIds((ids) => (e.target.checked ? [...ids, a.id] : ids.filter((x) => x !== a.id)))}
                  />
                  <span className="min-w-0 flex-1 truncate">{assetTitle(a)}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{CATEGORY_MAP[a.category].label}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </Field>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        {goal ? (
          <Button type="button" variant="destructive" onClick={remove} className="h-11">
            {confirmDelete ? "Tap again to delete" : "Delete"}
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" className="h-11 sm:min-w-32">
          {goal ? "Save changes" : "Add goal"}
        </Button>
      </div>
    </form>
  )
}
