"use client"

import { useState } from "react"
import { toast } from "sonner"
import { AmountInput, Field } from "@/components/form-fields"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { assetTitle } from "@/lib/assets"
import { isForeign } from "@/lib/currency"
import { CATEGORY_MAP, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/categories"
import { todayKey, uid } from "@/lib/format"
import type { AccountField, Transaction, TransactionType } from "@/lib/types"
import { selectLiquidAccounts, useAppDispatch, useAppSelector } from "@/store/hooks"
import { removeTransaction, saveTransaction } from "@/store/slices/transactionsSlice"

const NONE = "__none"

export function TransactionForm({ tx, defaultType = "expense", onDone }: { tx?: Transaction; defaultType?: TransactionType; onDone: () => void }) {
  const dispatch = useAppDispatch()
  const accounts = useAppSelector(selectLiquidAccounts)
  const autoAdjust = useAppSelector((s) => s.settings.autoAdjustBalance)

  const [type, setType] = useState<TransactionType>(tx?.type ?? defaultType)
  const [amount, setAmount] = useState<number | undefined>(tx?.amount)
  const [category, setCategory] = useState(tx?.category ?? "")
  const [date, setDate] = useState(tx?.date ?? todayKey())
  const [notes, setNotes] = useState(tx?.notes ?? "")
  const [account, setAccount] = useState(tx?.accountId ? `${tx.accountId}:${tx.accountField}` : NONE)
  const [affects, setAffects] = useState(tx?.affectsBalance ?? autoAdjust)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const categories = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
  const [accountId, accountField] = account === NONE ? [undefined, "balance" as AccountField] : (account.split(":") as [string, AccountField])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!amount) return void toast.error("Enter an amount.")
    if (!category) return void toast.error("Choose a category.")
    dispatch(
      saveTransaction({
        id: tx?.id ?? uid(),
        type,
        amount,
        category,
        date,
        notes: notes.trim() || undefined,
        accountId,
        accountField,
        affectsBalance: !!accountId && affects,
        createdAt: tx?.createdAt ?? Date.now(),
      }),
    )
    toast.success(tx ? "Transaction saved" : type === "income" ? "Income recorded" : "Expense recorded")
    onDone()
  }

  function remove() {
    if (!tx) return
    if (!confirmDelete) return setConfirmDelete(true)
    dispatch(removeTransaction(tx.id))
    toast.success(tx.affectsBalance ? "Transaction deleted. Account balance restored." : "Transaction deleted")
    onDone()
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <Tabs
        value={type}
        onValueChange={(v) => {
          setType(v as TransactionType)
          setCategory("")
        }}
      >
        <TabsList className="h-11 w-full">
          <TabsTrigger value="expense">Expense · Pengeluaran</TabsTrigger>
          <TabsTrigger value="income">Income · Pemasukan</TabsTrigger>
        </TabsList>
      </Tabs>

      <AmountInput label="Amount" value={amount} onChange={setAmount} required autoFocus={!tx} />

      <div className="grid grid-cols-2 gap-3">
        <Field label="Category">
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="h-11 w-full">
              <SelectValue placeholder="Choose" />
            </SelectTrigger>
            <SelectContent position="popper">
              {categories.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Date">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value || todayKey())} className="h-11 text-base md:text-sm" required />
        </Field>
      </div>

      <Field label={type === "income" ? "Received into" : "Paid from"}>
        <Select value={account} onValueChange={setAccount}>
          <SelectTrigger className="h-11 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectItem value={NONE}>No account</SelectItem>
            {accounts.length > 0 && <SelectSeparator />}
            {accounts.filter((a) => !isForeign("currency" in a ? a.currency : undefined)).map((a) => (
              <SelectItem key={a.id} value={`${a.id}:balance`}>
                {assetTitle(a)}
                <span className="text-muted-foreground">· {CATEGORY_MAP[a.category].label}</span>
              </SelectItem>
            ))}
            {accounts.some((a) => a.category === "digital" && !isForeign(a.currency)) && <SelectSeparator />}
            {accounts
              .filter((a) => a.category === "digital" && !isForeign(a.currency))
              .map((a) => (
                <SelectItem key={`${a.id}-cc`} value={`${a.id}:credit`}>
                  {assetTitle(a)}
                  <span className="text-muted-foreground">· Credit card</span>
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
      </Field>

      {accountId && (
        <label className="flex items-center justify-between gap-4 rounded-lg border px-3 py-2.5">
          <span className="text-sm">
            Update account balance
            <span className="block text-xs text-muted-foreground">
              {accountField === "credit"
                ? type === "expense"
                  ? "Adds to credit card usage."
                  : "Reduces credit card usage (payment)."
                : type === "expense"
                  ? "Subtracts from the balance."
                  : "Adds to the balance."}
            </span>
          </span>
          <Switch checked={affects} onCheckedChange={setAffects} />
        </label>
      )}

      <Field label="Notes (optional)">
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="text-base md:text-sm" />
      </Field>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        {tx ? (
          <Button type="button" variant="destructive" onClick={remove} className="h-11">
            {confirmDelete ? "Tap again to delete" : "Delete"}
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" className="h-11 sm:min-w-32">
          {tx ? "Save changes" : type === "income" ? "Record income" : "Record expense"}
        </Button>
      </div>
    </form>
  )
}
