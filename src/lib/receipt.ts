/**
 * Reads a bank / e-wallet success screen (text from iPhone's "Extract Text from Image") into transaction fields.
 * Rule-based: amounts like "Rp 1.250.000", Indonesian and English dates, and common Indonesian receipt wording.
 */
export interface ReceiptGuess {
  type: "expense" | "income" | "transfer"
  amount?: number
  fee?: number
  date?: string
  counterparty?: string
  /** Lower-cased words that may name the paying app or bank (e.g. "jago", "shopee"). */
  hints: string[]
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12,
}
const APPS = ["bca", "jago", "shopee", "shopeepay", "gopay", "ovo", "dana", "livin", "mandiri", "brimo", "bri", "bni", "seabank", "blu", "jenius", "flip", "linkaja"]

const toNumber = (raw: string) => {
  // "1.250.000" / "1.250.000,00" / "1,250,000.00" -> 1250000
  const s = raw.replace(/[.,](\d{2})$/, "").replace(/[.,\s]/g, "")
  const n = Number(s)
  return Number.isFinite(n) && n > 0 ? n : undefined
}

function findDate(text: string): string | undefined {
  const pad = (n: number) => String(n).padStart(2, "0")
  let m = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  m = text.match(/\b(\d{1,2})[\s-]([A-Za-z]{3})[a-z]*[\s-](\d{4})\b/)
  if (m && MONTHS[m[2].toLowerCase()]) return `${m[3]}-${pad(MONTHS[m[2].toLowerCase()])}-${pad(+m[1])}`
  m = text.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/)
  if (m) return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${pad(+m[2])}-${pad(+m[1])}`
  return undefined
}

export function parseReceipt(text: string): ReceiptGuess {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  const lower = text.toLowerCase()
  const money = /(?:rp|idr)\s*\.?\s*([\d][\d.,\s]*\d|\d)/i

  let amount: number | undefined
  let fee: number | undefined
  let fallback: number | undefined
  lines.forEach((line, i) => {
    const m = line.match(money)
    // Some apps put the label on one line and "Rp …" on the next.
    const label = `${lines[i - 1] ?? ""} ${line}`.toLowerCase()
    if (!m) return
    const n = toNumber(m[1])
    if (!n) return
    if (/biaya|admin|fee/.test(label)) fee ??= n
    else if (/saldo|balance|sisa|limit/.test(label)) return
    else if (/total|jumlah|nominal|amount|bayar|dibayar/.test(label)) amount ??= n
    else fallback ??= n
  })

  const type = /transfer|kirim uang|kirim dana|pindah dana|top ?up|isi saldo/.test(lower)
    ? "transfer"
    : /diterima|uang masuk|dana masuk|received|refund|cashback/.test(lower)
      ? "income"
      : "expense"

  let counterparty: string | undefined
  for (let i = 0; i < lines.length && !counterparty; i++) {
    const m = lines[i].match(/^(?:ke|kepada|penerima|tujuan|merchant|nama merchant|to|recipient|pembayaran ke|bayar ke)\s*:?\s*(.*)$/i)
    if (m) counterparty = (m[1] || lines[i + 1] || "").replace(/\s{2,}/g, " ").slice(0, 60) || undefined
  }

  return { type, amount: amount ?? fallback, fee, date: findDate(text), counterparty, hints: APPS.filter((a) => new RegExp(`\\b${a}\\b`).test(lower)) }
}
