import { assetTitle } from "./assets"
import { realizedGain } from "./returns"
import type { Asset, Transaction } from "./types"

const cell = (v: string | number | undefined) => {
  const s = v === undefined ? "" : String(v)
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Transactions as CSV, oldest first. Amounts are plain rupiah integers so spreadsheets read them as numbers. */
export function transactionsCsv(items: Transaction[], assets: Asset[]) {
  const name = (id?: string, field?: string) => {
    const a = id ? assets.find((x) => x.id === id) : undefined
    if (!a) return id ? "(deleted)" : ""
    return field === "credit" && a.category === "digital" ? `${assetTitle(a)} CC` : assetTitle(a)
  }
  const head = ["Date", "Type", "Category", "Amount", "Fee", "From / account", "To", "Quantity", "Realized gain", "Paid by", "Notes"]
  const rows = [...items]
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)
    .map((t) => [
      t.date,
      t.type,
      t.category,
      Math.round(t.amount),
      t.fee ? Math.round(t.fee) : undefined,
      name(t.accountId, t.accountField),
      t.type === "transfer" ? name(t.toAccountId, t.toAccountField) : undefined,
      t.qty,
      realizedGain(t) === undefined ? undefined : Math.round(realizedGain(t)!),
      t.holdingId ? name(t.holdingId) : undefined,
      t.notes,
    ])
  return [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")
}

/** Starts a browser download. The BOM makes Excel open UTF-8 text correctly. */
export function downloadText(filename: string, text: string, type = "text/csv") {
  const url = URL.createObjectURL(new Blob([type === "text/csv" ? "\uFEFF" + text : text], { type: `${type};charset=utf-8` }))
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
