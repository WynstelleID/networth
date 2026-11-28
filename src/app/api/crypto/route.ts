import { cacheLife } from "next/cache"
import type { NextRequest } from "next/server"

const ID_PATTERN = /^[a-z0-9-]{1,64}$/

async function fetchPrices(ids: string) {
  "use cache"
  cacheLife("minutes")
  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=idr,usd`
  const res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15_000) })
  if (!res.ok) throw new Error(`CoinGecko responded ${res.status}`)
  return (await res.json()) as Record<string, { idr?: number; usd?: number }>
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
    const ref = prices.tether ?? prices.bitcoin
    const usdIdr = ref && ref.usd ? ref.idr / ref.usd : null
    return Response.json({ prices, usdIdr, timestamp: new Date().toISOString() })
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Crypto price unavailable" }, { status: 502 })
  }
}
