"use client"

import { useState } from "react"
import { Repeat, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Money } from "@/components/money"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { TransactionForm } from "@/components/transactions/transaction-form"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { addDays, formatDate, todayKey } from "@/lib/format"
import type { Recurring } from "@/lib/types"
import { cn } from "@/lib/utils"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { advanceRecurring, removeRecurring } from "@/store/slices/recurringSlice"

const WINDOW_DAYS = 7

const signed = (r: Recurring) => (r.tx.type === "income" ? r.tx.amount : -(r.tx.amount + (r.tx.fee ?? 0)))

export function UpcomingCard({ className }: { className?: string }) {
  const dispatch = useAppDispatch()
  const items = useAppSelector((s) => s.recurring.items)
  const [recording, setRecording] = useState<Recurring | null>(null)
  const [managing, setManaging] = useState(false)
  const today = todayKey()
  const sorted = [...items].sort((a, b) => a.nextDate.localeCompare(b.nextDate))
  const soon = sorted.filter((r) => r.nextDate <= addDays(today, WINDOW_DAYS))
  const due = soon.filter((r) => r.nextDate <= today).length

  return (
    <Card className={cn("h-full", className)}>
      <CardHeader>
        <CardTitle>Upcoming</CardTitle>
        <CardDescription>
          {!items.length
            ? "Turn on Repeat monthly when recording a bill, salary or instalment."
            : due
              ? `${due} due now. Record or skip to move it to next month.`
              : soon.length
                ? `Due in the next ${WINDOW_DAYS} days.`
                : `Nothing due this week. Next on ${formatDate(sorted[0].nextDate, { day: "numeric", month: "short" })}.`}
        </CardDescription>
        {items.length > 0 && (
          <CardAction>
            <Button variant="ghost" size="sm" className="-my-2 -mr-2 h-11 rounded-lg text-xs text-muted-foreground" onClick={() => setManaging(true)}>
              <Repeat className="size-3.5" aria-hidden /> {items.length}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      {soon.length > 0 && (
        <CardContent>
          <ul className="divide-y">
            {soon.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="flex justify-between gap-2 text-sm font-medium">
                    <span className="truncate">{r.tx.notes || r.tx.category}</span>
                    <Money value={signed(r)} signed compact className="shrink-0" />
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    {r.nextDate < today ? (
                      <Badge variant="destructive" className="text-[10px]">
                        Overdue
                      </Badge>
                    ) : r.nextDate === today ? (
                      <Badge className="text-[10px]">Today</Badge>
                    ) : null}
                    {formatDate(r.nextDate, { day: "numeric", month: "short" })}
                  </p>
                </div>
                <Button variant="ghost" size="sm" className="h-11 px-2 text-xs text-muted-foreground" onClick={() => dispatch(advanceRecurring(r.id))}>
                  Skip
                </Button>
                <Button variant="outline" size="sm" className="h-11 rounded-lg" onClick={() => setRecording(r)}>
                  Record
                </Button>
              </li>
            ))}
          </ul>
        </CardContent>
      )}

      <ResponsiveDialog open={recording !== null} onOpenChange={(o) => !o && setRecording(null)} title="Record recurring">
        {recording && (
          <TransactionForm
            key={recording.id}
            prefill={{ ...recording.tx, date: recording.nextDate }}
            onSaved={() => dispatch(advanceRecurring(recording.id))}
            onDone={() => setRecording(null)}
          />
        )}
      </ResponsiveDialog>

      <ResponsiveDialog open={managing} onOpenChange={setManaging} title="Recurring" description="Monthly templates. Delete one to stop it.">
        {managing && <RecurringList />}
      </ResponsiveDialog>
    </Card>
  )
}

function RecurringList() {
  const dispatch = useAppDispatch()
  const items = useAppSelector((s) => s.recurring.items)
  const [confirm, setConfirm] = useState<string | null>(null)
  if (!items.length) return <p className="py-4 text-sm text-muted-foreground">No recurring transactions left.</p>
  return (
    <ul className="divide-y">
      {items.map((r) => (
        <li key={r.id} className="flex items-center gap-3 py-2.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{r.tx.notes || r.tx.category}</p>
            <p className="text-xs text-muted-foreground">
              Day {r.day} · next {formatDate(r.nextDate, { day: "numeric", month: "short" })} · <Money value={signed(r)} signed compact />
            </p>
          </div>
          <Button
            variant={confirm === r.id ? "destructive" : "ghost"}
            size={confirm === r.id ? "sm" : "icon"}
            className={cn("h-11", confirm !== r.id && "size-11")}
            aria-label={`Delete ${r.tx.category}`}
            onClick={() => {
              if (confirm !== r.id) return setConfirm(r.id)
              dispatch(removeRecurring(r.id))
              toast.success("Recurring deleted. Past transactions stay.")
            }}
          >
            {confirm === r.id ? "Tap again" : <Trash2 aria-hidden />}
          </Button>
        </li>
      ))}
    </ul>
  )
}
