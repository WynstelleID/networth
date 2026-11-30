import type { NextRequest } from "next/server"

const SYMBOL = /^\^?[A-Z0-9.\-]{1,15}$/

/** Last price per symbol from Yahoo Finance's public chart endpoint (no official API; failures return no price). */
async function quote(symbol: string) {
  const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=1d`, {
    headers: { "user-agent": "Mozilla/5.0", accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) return null
  const json = (await res.json()) as { chart?: { result?: { meta?: { regularMarketPrice?: number; currency?: string } }[] } }
  const meta = json.chart?.result?.[0]?.meta
  return meta?.regularMarketPrice ? { price: meta.regularMarketPrice, currency: meta.currency ?? "" } : null
}

export async function GET(request: NextRequest) {
  const symbols = [
    ...new Set(
      (request.nextUrl.searchParams.get("symbols") ?? "")
        .split(",")
        .map((s) => s.trim().toUpperCase())
        .filter((s) => SYMBOL.test(s)),
    ),
  ].slice(0, 60)
  const results = await Promise.allSettled(symbols.map(quote))
  const prices: Record<string, { price: number; currency: string }> = {}
  results.forEach((r, i) => r.status === "fulfilled" && r.value && (prices[symbols[i]] = r.value))
  if (symbols.length && !Object.keys(prices).length) return Response.json({ error: "Stock prices unavailable" }, { status: 502 })
  return Response.json({ prices, timestamp: new Date().toISOString() }, { headers: { "cache-control": "no-store" } })
}
