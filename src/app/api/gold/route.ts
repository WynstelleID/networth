import { cacheLife } from "next/cache"
import type { NextRequest } from "next/server"

const BASE = "https://logam-mulia-api.iamutaki.workers.dev/api/prices"

interface UpstreamRow {
  material: string
  materialType: string
  weight: number
  weightUnit: string
  sellPrice: number
  buybackPrice: number
  recordedDate: string
}

interface Quote {
  sell: number
  buyback: number
  source: string
  date: string
}

async function fetchSource(source: string, refresh: boolean): Promise<UpstreamRow[]> {
  const res = await fetch(`${BASE}/${source}${refresh ? "?refresh=true" : ""}`, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) throw new Error(`${source} responded ${res.status}`)
  const json = (await res.json()) as { success: boolean; data?: UpstreamRow[] }
  if (!json.success || !Array.isArray(json.data)) throw new Error(`${source} returned no data`)
  return json.data
}

/** Picks the 1 gram gold row whose type matches, with a positive sell price. */
function pick(rows: UpstreamRow[], match: (type: string) => boolean, source: string): Quote | undefined {
  const row = rows.find(
    (r) => r.material === "gold" && r.weight === 1 && r.sellPrice > 0 && match(r.materialType.toUpperCase()),
  )
  return row && { sell: row.sellPrice, buyback: row.buybackPrice || 0, source, date: row.recordedDate }
}

async function buildQuotes(refresh: boolean) {
  const [aneka, galeri] = await Promise.allSettled([fetchSource("anekalogam", refresh), fetchSource("galeri24", refresh)])
  const a = aneka.status === "fulfilled" ? aneka.value : []
  const g = galeri.status === "fulfilled" ? galeri.value : []
  const prices = {
    antam:
      pick(a, (t) => t.includes("ANTAM") && !t.includes("CERTICARD"), "anekalogam") ??
      pick(a, (t) => t.includes("ANTAM"), "anekalogam") ??
      pick(g, (t) => t.startsWith("ANTAM"), "galeri24"),
    ubs: pick(g, (t) => t === "UBS", "galeri24"),
    galeri24: pick(g, (t) => t === "GALERI 24", "galeri24"),
  }
  if (!prices.antam && !prices.ubs && !prices.galeri24) throw new Error("No gold prices available from upstream")
  return { prices, timestamp: new Date().toISOString() }
}

async function cachedQuotes() {
  "use cache"
  cacheLife("hours")
  return buildQuotes(false)
}

export async function GET(request: NextRequest) {
  const refresh = request.nextUrl.searchParams.get("refresh") === "1"
  try {
    const data = refresh ? await buildQuotes(true) : await cachedQuotes()
    return Response.json(data)
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Gold price unavailable" }, { status: 502 })
  }
}
