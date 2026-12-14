import { createSlice, type PayloadAction } from "@reduxjs/toolkit"
import type { Transaction } from "@/lib/types"
import { applyMerged, hydrate, resetAll } from "../actions"
import { isSale, saleCostBasis } from "@/lib/returns"
import { usdIdrRate } from "@/lib/valuation"
import { adjustBalance, adjustHolding } from "./assetsSlice"
import type { AppThunk } from "../index"

export interface TransactionsState {
  items: Transaction[]
}

export const initialTransactionsState: TransactionsState = { items: [] }

const transactionsSlice = createSlice({
  name: "transactions",
  initialState: initialTransactionsState,
  reducers: {
    upsertTransaction(state, action: PayloadAction<Transaction>) {
      const now = Date.now()
      // createdAt 0 = new transaction; stamped here so components stay free of impure calls.
      const tx = { ...action.payload, createdAt: action.payload.createdAt || now, updatedAt: now }
      const i = state.items.findIndex((t) => t.id === tx.id)
      if (i === -1) state.items.push(tx)
      else state.items[i] = tx
    },
    deleteTransaction(state, action: PayloadAction<string>) {
      state.items = state.items.filter((t) => t.id !== action.payload)
    },
  },
  extraReducers: (b) => {
    b.addCase(hydrate, (state, { payload }) => ({ ...initialTransactionsState, ...payload?.transactions }))
    b.addCase(resetAll, () => initialTransactionsState)
    b.addCase(applyMerged, (state, { payload }) => {
      state.items = payload.transactions
    })
  },
})

export const { upsertTransaction, deleteTransaction } = transactionsSlice.actions

/** Income adds to a balance; expense subtracts. On a credit card the sign flips: spending raises usage. */
/** Adds money to an account: raises a balance, or lowers credit card usage. Negative takes money out. */
const move = (id: string, field: Transaction["accountField"], amount: number) =>
  adjustBalance({ id, field, delta: field === "credit" ? -amount : amount })

/**
 * Income adds to the account; expense takes from it (on a credit card, spending raises usage).
 * A transfer takes amount + fee from the source and adds amount to the destination.
 * With an investment side it's a sale (holding → account: units leave, money arrives) or a purchase
 * (account → holding: money + fee leave, units arrive and the cost basis grows by amount + fee).
 * `direction` -1 undoes a previously applied transaction (edit or delete).
 */
const applyEffect =
  (tx: Transaction, direction: 1 | -1): AppThunk =>
  (dispatch, getState) => {
    if (!tx.affectsBalance || !tx.accountId) return
    if (tx.type === "transfer") {
      const fee = tx.fee ?? 0
      const state = getState()
      const isMutual = (id?: string) => state.assets.items.find((a) => a.id === id)?.category === "mutual"

      // A foreign-currency balance (e.g. an SGD pocket) moves by qty in its own currency; the rupiah side moves by amount.
      const foreignBal = (aid?: string, field?: string) => {
        const a = field === "balance" ? state.assets.items.find((x) => x.id === aid) : undefined
        return !!a && "currency" in a && !!a.currency && a.currency !== "IDR"
      }
      if (foreignBal(tx.accountId, tx.accountField)) dispatch(move(tx.accountId, "balance", -(tx.qty ?? 0) * direction))
      else if (tx.accountField === "holding") {
        const units = isMutual(tx.accountId) ? tx.amount + fee : (tx.qty ?? 0)
        dispatch(adjustHolding({ id: tx.accountId, units: -units * direction, cost: 0 }))
      } else dispatch(move(tx.accountId, tx.accountField, -(tx.amount + fee) * direction))

      if (!tx.toAccountId) return
      if (foreignBal(tx.toAccountId, tx.toAccountField)) dispatch(move(tx.toAccountId, "balance", (tx.qty ?? 0) * direction))
      else if (tx.toAccountField === "holding") {
        const cost = (tx.amount + fee) * direction
        const rate = usdIdrRate(state.prices)
        const units = isMutual(tx.toAccountId) ? tx.amount : (tx.qty ?? 0)
        dispatch(adjustHolding({ id: tx.toAccountId, units: units * direction, cost, costUsd: rate ? cost / rate : 0 }))
      } else dispatch(move(tx.toAccountId, tx.toAccountField ?? "balance", tx.amount * direction))
      return
    }
    dispatch(move(tx.accountId, tx.accountField, (tx.type === "income" ? tx.amount : -tx.amount) * direction))
  }

/** Saves and applies a transaction. Sales get their cost basis stamped first; returns what was stored. */
export const saveTransaction =
  (tx: Transaction): AppThunk<Transaction> =>
  (dispatch, getState) => {
    const prev = getState().transactions.items.find((t) => t.id === tx.id)
    if (prev) dispatch(applyEffect(prev, -1))
    // Read the holding after undoing the previous version, so an edit is priced on the same units.
    const state = getState()
    const holding = isSale(tx) ? state.assets.items.find((a) => a.id === tx.accountId) : undefined
    const stored = holding ? { ...tx, costBasis: saleCostBasis(holding, tx, usdIdrRate(state.prices)) } : tx
    dispatch(upsertTransaction(stored))
    dispatch(applyEffect(stored, 1))
    return stored
  }

export const removeTransaction =
  (id: string): AppThunk =>
  (dispatch, getState) => {
    const prev = getState().transactions.items.find((t) => t.id === id)
    if (!prev) return
    dispatch(applyEffect(prev, -1))
    dispatch(deleteTransaction(id))
  }

export default transactionsSlice.reducer
