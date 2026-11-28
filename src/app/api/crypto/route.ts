import { cacheLife } from "next/cache"
import type { NextRequest } from "next/server"
import { FX_CURRENCIES } from "@/lib/currency"

const ID_PATTERN = /^[a-z0-9-]{1,64}$/
const FX = FX_CURRENCIES.map((c) => c.code.toLowerCase())

async function fetchPrices(ids: string) {
  "use cache"
  cacheLife("minutes")
  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=idr,${FX.join(",")}`
  const res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15_000) })
  if (!res.ok) throw new Error(`CoinGecko responded ${res.status}`)
  return (await res.json()) as Record<string, Record<string, number | undefined>>
}

export async function GET(request: NextRequest) {
  const requested = (request.nextUrl.searchParams.get("ids") ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => ID_PATTERN.test(s))
  const ids = [...new Set(["tether", "bitcoin", ...requested])].sort().slice(0, 50)

  try {
    const raw = await fetchPrices(ids.join(","))
    const prices: Record<string, { idr: number; usd: number }> = {}
    for (const [id, q] of Object.entries(raw)) if (q.idr) prices[id] = { idr: q.idr, usd: q.usd ?? 0 }
    // IDR per unit of each currency, via a stablecoin quoted in both.
    const ref = raw.tether?.idr ? raw.tether : raw.bitcoin
    const fx: Record<string, number> = {}
    for (const c of FX) if (ref?.idr && ref[c]) fx[c.toUpperCase()] = ref.idr / ref[c]!
    return Response.json({ prices, usdIdr: fx.USD ?? null, fx, timestamp: new Date().toISOString() })
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Crypto price unavailable" }, { status: 502 })
  }
}
