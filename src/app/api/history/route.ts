import type { NextRequest } from "next/server"

const RANGES = { "1mo": 30, "3mo": 90, "1y": 365, "5y": 1825 } as const
type Range = keyof typeof RANGES

/**
 * Daily price history. `kind=stock&symbol=BBCA.JK` (Yahoo, symbol currency) or `kind=crypto&id=bitcoin` (CoinGecko, IDR).
 * Returns `{ points: [{ date, price }] }`, oldest first.
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams
  const range = (q.get("range") ?? "1y") as Range
  if (!(range in RANGES)) return Response.json({ error: "Bad range" }, { status: 400 })
  const day = (ms: number) => new Date(ms).toISOString().slice(0, 10)
  try {
    if (q.get("kind") === "stock") {
      const symbol = (q.get("symbol") ?? "").toUpperCase()
      if (!/^\^?[A-Z0-9.\-]{1,15}$/.test(symbol)) return Response.json({ error: "Bad symbol" }, { status: 400 })
      const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=1d`, {
        headers: { "user-agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(12_000),
      })
      const r = ((await res.json()) as { chart?: { result?: { timestamp?: number[]; indicators?: { quote?: { close?: (number | null)[] }[] } }[] } }).chart?.result?.[0]
      const closes = r?.indicators?.quote?.[0]?.close ?? []
      const points = (r?.timestamp ?? []).map((t, i) => ({ date: day(t * 1000), price: closes[i] })).filter((p): p is { date: string; price: number } => !!p.price)
      return Response.json({ points })
    }
    if (q.get("kind") === "crypto") {
      const id = (q.get("id") ?? "").toLowerCase()
      if (!/^[a-z0-9-]{1,64}$/.test(id)) return Response.json({ error: "Bad id" }, { status: 400 })
      const res = await fetch(`https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=idr&days=${Math.min(RANGES[range], 365)}&interval=daily`, {
        signal: AbortSignal.timeout(12_000),
      })
      if (!res.ok) throw new Error(`CoinGecko responded ${res.status}`)
      const { prices = [] } = (await res.json()) as { prices?: [number, number][] }
      return Response.json({ points: prices.map(([t, price]) => ({ date: day(t), price })) })
    }
    return Response.json({ error: "Unknown kind" }, { status: 400 })
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "History unavailable" }, { status: 502 })
  }
}
