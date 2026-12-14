"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowDownUp, Info } from "lucide-react"
import { toast } from "sonner"
import { AmountInput, DecimalInput, Field, toNum } from "@/components/form-fields"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { assetTitle, holdingUnit, holdingUnits, INVESTMENT_CATEGORIES } from "@/lib/assets"
import { isForeign } from "@/lib/currency"
import { spendingByCategory } from "@/lib/cashflow"
import { CATEGORY_MAP, DIVIDEND_CATEGORY, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/categories"
import { realizedGain } from "@/lib/returns"
import { formatIDR, formatNumber, formatPercent, nextMonthly, todayKey, uid } from "@/lib/format"
import type { AccountField, Asset, LiquidAsset, LoanAsset, Transaction, TransactionType } from "@/lib/types"
import { selectLiquidAccounts, useAppDispatch, useAppSelector } from "@/store/hooks"
import { addRecurring } from "@/store/slices/recurringSlice"
import { removeTransaction, saveTransaction } from "@/store/slices/transactionsSlice"

const NONE = "__none"
export const TRANSFER_CATEGORY = "Transfer"
export const CC_PAYMENT_CATEGORY = "Bayar kartu kredit"
export const LOAN_PAYMENT_CATEGORY = "Bayar cicilan"
export const SELL_CATEGORY = "Jual investasi"
export const BUY_CATEGORY = "Beli investasi"

const parseAccount = (v: string): [string | undefined, AccountField] =>
  v === NONE ? [undefined, "balance"] : (v.split(":") as [string, AccountField])

/** Select with a real placeholder: Radix shows the placeholder when the value is "". */
function AccountSelect({
  label,
  value,
  onChange,
  options,
  empty,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: React.ReactNode
  empty: boolean
}) {
  return (
    <Field label={label}>
      <Select value={value === NONE ? "" : value} onValueChange={onChange}>
        <SelectTrigger className="h-11 w-full" aria-label={`${label} account`}>
          <SelectValue placeholder="Choose account" />
        </SelectTrigger>
        <SelectContent position="popper">
          {empty ? (
            <div className="px-3 py-2.5 text-sm text-muted-foreground">No accounts yet. Add one in Assets.</div>
          ) : (
            options
          )}
        </SelectContent>
      </Select>
    </Field>
  )
}

/** Rupiah balances, plus rupiah credit cards and loans when `loans` is given. Foreign-currency balances can't take IDR amounts. */
function AccountOptions({
  accounts,
  credit,
  exclude,
  foreign,
  loans = [],
}: {
  accounts: LiquidAsset[]
  credit: boolean
  exclude?: string
  foreign?: boolean
  loans?: LoanAsset[]
}) {
  const balances = accounts.filter((a) => foreign || !isForeign("currency" in a ? a.currency : undefined))
  const cards = credit ? accounts.filter((a) => a.category === "digital" && !isForeign(a.currency)) : []
  return (
    <>
      {balances
        .filter((a) => `${a.id}:balance` !== exclude)
        .map((a) => (
          <SelectItem key={a.id} value={`${a.id}:balance`}>
            {assetTitle(a)}
            <span className="text-muted-foreground">
              · {"currency" in a && isForeign(a.currency) ? a.currency : CATEGORY_MAP[a.category].label}
            </span>
          </SelectItem>
        ))}
      {cards.length > 0 && <SelectSeparator />}
      {cards
        .filter((a) => `${a.id}:credit` !== exclude)
        .map((a) => (
          <SelectItem key={`${a.id}-cc`} value={`${a.id}:credit`}>
            {assetTitle(a)}
            <span className="text-muted-foreground">· Credit card</span>
          </SelectItem>
        ))}
      {credit && loans.length > 0 && <SelectSeparator />}
      {credit &&
        loans
          .filter((a) => `${a.id}:credit` !== exclude)
          .map((a) => (
            <SelectItem key={`${a.id}-loan`} value={`${a.id}:credit`}>
              {assetTitle(a)}
              <span className="text-muted-foreground">· {CATEGORY_MAP.loan.label}</span>
            </SelectItem>
          ))}
    </>
  )
}

/** Stocks, crypto, gold and mutual funds, as the investment side of a sale or purchase. */
function InvestmentOptions({ investments, exclude }: { investments: Asset[]; exclude?: string }) {
  const list = investments.filter((a) => `${a.id}:holding` !== exclude)
  if (!list.length) return null
  return (
    <>
      <SelectSeparator />
      <div className="px-2 pt-1.5 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Investments</div>
      {list.map((a) => {
        const unit = holdingUnit(a)
        return (
          <SelectItem key={`${a.id}-h`} value={`${a.id}:holding`}>
            {assetTitle(a)}
            <span className="text-muted-foreground">
              · {unit ? `${formatNumber(holdingUnits(a))} ${unit}` : CATEGORY_MAP[a.category].label}
            </span>
          </SelectItem>
        )
      })}
    </>
  )
}

export function TransactionForm({
  tx,
  prefill,
  defaultType = "expense",
  onDone,
  onSaved,
}: {
  tx?: Transaction
  /** Initial values for a new transaction (e.g. read from a receipt). Ignored when editing. */
  prefill?: Partial<Transaction>
  defaultType?: TransactionType
  onDone: () => void
  /** Called with the saved transaction (not on delete). When set, the repeat-monthly option is hidden. */
  onSaved?: (tx: Transaction) => void
}) {
  const init = tx ?? prefill
  const dispatch = useAppDispatch()
  const accounts = useAppSelector(selectLiquidAccounts)
  const assets = useAppSelector((s) => s.assets.items)
  const investments = assets.filter((a) => (INVESTMENT_CATEGORIES as readonly string[]).includes(a.category))
  const loans = assets.filter((a): a is LoanAsset => a.category === "loan")
  const autoAdjust = useAppSelector((s) => s.settings.autoAdjustBalance)
  const budgets = useAppSelector((s) => s.settings.budgets)
  const allTx = useAppSelector((s) => s.transactions.items)

  const [type, setType] = useState<TransactionType>(init?.type ?? defaultType)
  const [amount, setAmount] = useState<number | undefined>(init?.amount)
  const [fee, setFee] = useState<number | undefined>(init?.fee)
  const [qty, setQty] = useState(init?.qty ? String(init.qty) : "")
  const [category, setCategory] = useState(init?.type === "transfer" ? "" : (init?.category ?? ""))
  const [date, setDate] = useState(init?.date ?? todayKey())
  const [notes, setNotes] = useState(init?.notes ?? "")
  const [account, setAccount] = useState(init?.accountId ? `${init.accountId}:${init.accountField ?? "balance"}` : NONE)
  const [toAccount, setToAccount] = useState(init?.toAccountId ? `${init.toAccountId}:${init.toAccountField ?? "balance"}` : NONE)
  const [affects, setAffects] = useState(init?.affectsBalance ?? autoAdjust)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [repeat, setRepeat] = useState(false)
  const [holdingId, setHoldingId] = useState(init?.holdingId ?? NONE)

  const transfer = type === "transfer"
  const categories = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
  const dividend = type === "income" && category === DIVIDEND_CATEGORY
  const [accountId, accountField] = parseAccount(account)
  const [toAccountId, toAccountField] = parseAccount(toAccount)
  const ccPayment = transfer && toAccountField === "credit"
  const loanPayment = ccPayment && loans.some((a) => a.id === toAccountId)
  const onLoan = !transfer && loans.some((a) => a.id === accountId)
  const rupiahCount = accounts.filter((a) => !isForeign("currency" in a ? a.currency : undefined)).length
  const sell = transfer && accountField === "holding"
  const buy = transfer && toAccountField === "holding"
  const holding = sell ? assets.find((a) => a.id === accountId) : buy ? assets.find((a) => a.id === toAccountId) : undefined
  const fxOf = (aid?: string, field?: string) => {
    const a = field === "balance" ? assets.find((x) => x.id === aid) : undefined
    return a && "currency" in a && isForeign(a.currency) ? a.currency : null
  }
  const fxFrom = transfer ? fxOf(accountId, accountField) : null
  const fxTo = transfer ? fxOf(toAccountId, toAccountField) : null
  const fx = fxFrom ?? fxTo
  const unit = holding ? holdingUnit(holding) : fx

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!amount) return void toast.error("Enter an amount.")
    if (transfer) {
      if (!accountId) return void toast.error("Choose the account the money leaves.")
      if (!toAccountId) return void toast.error("Choose the account the money goes to.")
      if (account === toAccount) return void toast.error("From and To must be different accounts.")
      if (fxFrom && fxTo) return void toast.error("One side must be a rupiah account.")
      if (fx && !(toNum(qty) > 0)) return void toast.error(`Enter how many ${fx} you ${fxTo ? "received" : "sold"}.`)
      if (holding && unit && !(toNum(qty) > 0)) return void toast.error(`Enter how many ${unit} you ${sell ? "sold" : "bought"}.`)
      if (sell && holding) {
        // When editing, this transaction's own units were already taken out; count them back in.
        const own = tx?.accountId === holding.id && tx.accountField === "holding" ? (unit ? (tx.qty ?? 0) : tx.amount + (tx.fee ?? 0)) : 0
        const available = holdingUnits(holding) + own
        const selling = unit ? toNum(qty) : amount + (fee ?? 0)
        if (selling > available + 1e-9)
          return void toast.error(
            unit
              ? `You only hold ${formatNumber(available)} ${unit} of ${assetTitle(holding)}.`
              : `${assetTitle(holding)} is only worth ${formatIDR(available)}.`,
          )
      }
    } else if (!category) return void toast.error("Choose a category.")

    const saved: Transaction = {
      id: tx?.id ?? uid(),
      type,
      amount,
      category: transfer
        ? sell
          ? SELL_CATEGORY
          : buy
            ? BUY_CATEGORY
            : loanPayment
              ? LOAN_PAYMENT_CATEGORY
              : ccPayment
                ? CC_PAYMENT_CATEGORY
                : fxTo
                  ? "Beli valas"
                  : fxFrom
                    ? "Jual valas"
                    : TRANSFER_CATEGORY
        : category,
      date,
      notes: notes.trim() || undefined,
      accountId,
      accountField,
      affectsBalance: transfer ? true : !!accountId && affects,
      ...(transfer ? { toAccountId, toAccountField, fee: fee || undefined, qty: (holding && unit) || fx ? toNum(qty) : undefined } : {}),
      ...(dividend && holdingId !== NONE ? { holdingId } : {}),
      createdAt: tx?.createdAt ?? 0,
    }
    const gain = realizedGain(dispatch(saveTransaction(saved)))
    if (repeat) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { id, date: _d, createdAt, updatedAt, ...template } = saved
      const day = Number(date.slice(8, 10))
      dispatch(addRecurring({ id: uid(), tx: template, day, nextDate: nextMonthly(date, day) }))
    }
    onSaved?.(saved)
    toast.success(
      tx
        ? "Transaction saved"
        : sell
          ? gain === undefined
            ? "Sale recorded"
            : `Sale recorded · ${gain >= 0 ? "gain" : "loss"} ${formatIDR(Math.abs(gain))}`
          : buy
            ? "Purchase recorded"
            : transfer
              ? loanPayment
                ? "Loan payment recorded"
                : ccPayment
                  ? "Card payment recorded"
                  : "Transfer recorded"
              : type === "income"
                ? "Income recorded"
                : "Expense recorded",
    )
    const limit = type === "expense" ? budgets[category] : undefined
    if (limit) {
      const others = spendingByCategory(allTx.filter((t) => t.id !== tx?.id), date.slice(0, 7))[category] ?? 0
      const ratio = (others + amount) / limit
      if (ratio >= 1) toast.warning(`${category} is over budget this month (${formatPercent(ratio, 0)}).`)
      else if (ratio >= 0.8) toast.warning(`${formatPercent(ratio, 0)} of the ${category} budget used this month.`)
    }
    onDone()
  }

  function remove() {
    if (!tx) return
    if (!confirmDelete) return setConfirmDelete(true)
    dispatch(removeTransaction(tx.id))
    toast.success(tx.affectsBalance ? "Transaction deleted. Account balances restored." : "Transaction deleted")
    onDone()
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <Tabs
        value={type}
        onValueChange={(v) => {
          setType(v as TransactionType)
          setCategory("")
          // A transfer can't come from a credit card; reset a card choice when switching to it.
          if (v === "transfer" && accountField === "credit") setAccount(NONE)
        }}
      >
        <TabsList className="h-11 w-full">
          <TabsTrigger value="expense">Expense</TabsTrigger>
          <TabsTrigger value="income">Income</TabsTrigger>
          <TabsTrigger value="transfer">Transfer</TabsTrigger>
        </TabsList>
      </Tabs>

      <AmountInput
        label={sell ? "Amount received" : buy ? "Amount paid" : "Amount"}
        value={amount}
        onChange={setAmount}
        required
        autoFocus={!tx}
      />

      {transfer ? (
        <>
          <div className="grid gap-1 rounded-xl border p-3">
            <AccountSelect
              label="From"
              value={account}
              onChange={setAccount}
              options={
                <>
                  <AccountOptions accounts={accounts} credit={false} exclude={toAccount} foreign={!buy && !fxTo} />
                  {!buy && <InvestmentOptions investments={investments} exclude={toAccount} />}
                </>
              }
              empty={!rupiahCount && !investments.length}
            />
            <div className="flex items-center gap-2 pt-2" aria-hidden={toAccountField === "credit"}>
              <span className="h-px flex-1 bg-border" />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Swap From and To"
                disabled={toAccountField === "credit"}
                onClick={() => {
                  setAccount(toAccount)
                  setToAccount(account)
                }}
                className="size-9 rounded-full"
              >
                <ArrowDownUp aria-hidden />
              </Button>
              <span className="h-px flex-1 bg-border" />
            </div>
            <AccountSelect
              label="To"
              value={toAccount}
              onChange={setToAccount}
              options={
                <>
                  <AccountOptions accounts={accounts} credit exclude={account} foreign={!sell && !fxFrom} loans={loans} />
                  {!sell && <InvestmentOptions investments={investments} exclude={account} />}
                </>
              }
              empty={!rupiahCount && !investments.length}
            />
          </div>
          {(rupiahCount === 0 || accounts.length + investments.length < 2) && (
            <p className="-mt-2 text-xs text-muted-foreground">
              Transfers need two accounts: rupiah balances (ATM Bank, Bank Digital, E-Commerce, Cash) or one balance and an investment.{" "}
              <Link href="/assets" className="font-medium text-foreground underline underline-offset-2" onClick={onDone}>
                Add one in Assets
              </Link>
            </p>
          )}

          {fx && !holding && (
            <DecimalInput
              label={fxTo ? `Received (${fx})` : `Sold (${fx})`}
              value={qty}
              onChange={setQty}
              suffix={fx}
              hint={amount && toNum(qty) > 0 ? `Rate: ${formatIDR(amount / toNum(qty))} per ${fx}` : `Amount above is in rupiah; enter the ${fx} side here.`}
              required
            />
          )}
          {holding && unit && (
            <DecimalInput
              label={sell ? `Sold (${unit})` : `Bought (${unit})`}
              value={qty}
              onChange={setQty}
              suffix={unit}
              hint={`${assetTitle(holding)} holds ${formatNumber(holdingUnits(holding))} ${unit} now.`}
              required
            />
          )}

          <div className="grid grid-cols-2 items-start gap-3">
            <AmountInput label={loanPayment ? "Interest (optional)" : "Fee (optional)"} value={fee} onChange={setFee} />
            <Field label="Date">
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value || todayKey())} className="h-11 w-full min-w-0 appearance-none text-base md:text-sm [&::-webkit-date-and-time-value]:text-left" required />
            </Field>
          </div>
          <p className="-mt-2 flex gap-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {sell
              ? `Takes the ${unit ? "units" : "value"} out of ${holding ? assetTitle(holding) : "the investment"} and adds the amount received to To. Not counted as income; the fee is counted as an expense.`
              : buy
                ? `Takes amount + fee from From and adds the ${unit ? "units" : "value"} to ${holding ? assetTitle(holding) : "the investment"}, updating its average buy price.`
                : loanPayment
                  ? "Amount lowers what you still owe; interest is taken from From too and counted as an expense."
                  : ccPayment
                    ? "Lowers the card usage and the From balance. Not counted as spending; the fee is."
                    : "Both balances update. Not counted as income or spending; the fee is taken from From and counted as an expense."}
          </p>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 items-start gap-3">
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
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value || todayKey())} className="h-11 w-full min-w-0 appearance-none text-base md:text-sm [&::-webkit-date-and-time-value]:text-left" required />
            </Field>
          </div>

          {dividend && investments.length > 0 && (
            <Field label="Paid by (optional)" hint="Counts toward this investment's returns.">
              <Select value={holdingId} onValueChange={setHoldingId}>
                <SelectTrigger className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value={NONE}>Not linked</SelectItem>
                  <SelectSeparator />
                  {investments.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {assetTitle(a)}
                      <span className="text-muted-foreground">· {CATEGORY_MAP[a.category].label}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}

          <Field label={type === "income" ? "Received into" : "Paid from"}>
            <Select value={account} onValueChange={setAccount}>
              <SelectTrigger className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem value={NONE}>No account</SelectItem>
                {accounts.length > 0 && <SelectSeparator />}
                <AccountOptions accounts={accounts} credit loans={loans} />
              </SelectContent>
            </Select>
          </Field>

          {accountId && (
            <label className="flex items-center justify-between gap-4 rounded-lg border px-3 py-2.5">
              <span className="text-sm">
                Update account balance
                <span className="block text-xs text-muted-foreground">
                  {onLoan
                    ? type === "expense"
                      ? "Adds to what you owe (e.g. paylater)."
                      : "Reduces what you owe."
                    : accountField === "credit"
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
        </>
      )}

      {!tx && !onSaved && (
        <label className="flex items-center justify-between gap-4 rounded-lg border px-3 py-2.5">
          <span className="text-sm">
            Repeat monthly
            <span className="block text-xs text-muted-foreground">
              Shows up in Upcoming on day {Number(date.slice(8, 10))} each month, ready to record.
            </span>
          </span>
          <Switch checked={repeat} onCheckedChange={setRepeat} />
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
          {tx
            ? "Save changes"
            : sell
              ? "Record sale"
              : buy
                ? "Record purchase"
                : transfer
                  ? ccPayment
                    ? "Record payment"
                    : "Record transfer"
                  : type === "income"
                    ? "Record income"
                    : "Record expense"}
        </Button>
      </div>
    </form>
  )
}
