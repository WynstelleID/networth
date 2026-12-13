const idr = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
})

const idrCompact = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  notation: "compact",
  maximumFractionDigits: 1,
})

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
})

const num = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 8 })

export const formatIDR = (v: number) => idr.format(Math.round(v || 0))
export const formatIDRCompact = (v: number) => idrCompact.format(v || 0)
export const formatUSD = (v: number) => usd.format(v || 0)
export const formatNumber = (v: number) => num.format(v || 0)
export const formatPercent = (v: number, digits = 1) =>
  `${(v * 100).toLocaleString("id-ID", { maximumFractionDigits: digits, minimumFractionDigits: digits })}%`

export const MASK = "••••••"

export function todayKey(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

export function monthKey(d = new Date()) {
  return todayKey(d).slice(0, 7)
}

export function parseDateKey(key: string) {
  const [y, m, d] = key.split("-").map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function addDays(key: string, n: number) {
  const d = parseDateKey(key)
  d.setDate(d.getDate() + n)
  return todayKey(d)
}

/** Same day next month after `key`, clamped to the month's last day (31 Jan → 28/29 Feb → 31 Mar). */
export function nextMonthly(key: string, day: number) {
  const d = parseDateKey(key)
  const last = new Date(d.getFullYear(), d.getMonth() + 2, 0).getDate()
  return todayKey(new Date(d.getFullYear(), d.getMonth() + 1, Math.min(day, last)))
}

export function formatDate(key: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  return parseDateKey(key).toLocaleDateString("id-ID", opts)
}

export function formatMonth(key: string) {
  return parseDateKey(`${key}-01`).toLocaleDateString("id-ID", { month: "long", year: "numeric" })
}

export function formatDateTime(ts: number) {
  return new Date(ts).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export function uid() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
