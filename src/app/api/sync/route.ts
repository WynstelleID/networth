import { createHash, timingSafeEqual } from "node:crypto"
import type { NextRequest } from "next/server"
import { syncStore } from "@/lib/server/sync-store"

const VAULT = /^[0-9a-f]{32}$/
const TOKEN = /^[0-9a-f]{64}$/
const MAX_BYTES = 2 * 1024 * 1024
const NO_STORE = { "cache-control": "no-store" }

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: NO_STORE })
const hash = (token: string) => createHash("sha256").update(token).digest("hex")
const sameHash = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

function credentials(req: NextRequest) {
  const vault = req.headers.get("x-vault") ?? ""
  const token = req.headers.get("x-token") ?? ""
  return VAULT.test(vault) && TOKEN.test(token) ? { vault, tokenHash: hash(token) } : null
}

/** Returns the encrypted payload. The server can't read it: the key never leaves the user's devices. */
export async function GET(req: NextRequest) {
  const cred = credentials(req)
  if (!cred) return json({ error: "Missing or malformed sync credentials" }, 400)
  try {
    const hit = await syncStore().store.get(cred.vault)
    if (!hit) return json({ payload: null, etag: null })
    if (!sameHash(hit.tokenHash, cred.tokenHash)) return json({ error: "Sync code doesn't match" }, 403)
    return json({ payload: hit.data, etag: hit.etag })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Sync storage unavailable" }, 503)
  }
}

/** Writes only if nobody else wrote since the client's read (etag), so concurrent devices merge instead of overwrite. */
export async function PUT(req: NextRequest) {
  const cred = credentials(req)
  if (!cred) return json({ error: "Missing or malformed sync credentials" }, 400)
  const raw = await req.text()
  if (raw.length > MAX_BYTES) return json({ error: "Sync data too large" }, 413)

  let body: { payload?: { v?: number; iv?: unknown; ct?: unknown; z?: unknown }; etag?: string | null }
  try {
    body = JSON.parse(raw)
  } catch {
    return json({ error: "Invalid JSON" }, 400)
  }
  const p = body.payload
  if (!p || p.v !== 1 || typeof p.iv !== "string" || typeof p.ct !== "string" || typeof p.z !== "boolean")
    return json({ error: "Invalid encrypted payload" }, 400)

  try {
    const { store } = syncStore()
    const cur = await store.get(cred.vault)
    if (cur && !sameHash(cur.tokenHash, cred.tokenHash)) return json({ error: "Sync code doesn't match" }, 403)
    if (cur && body.etag !== cur.etag) return json({ error: "Changed on another device" }, 409)
    const payload = { v: 1, iv: p.iv, ct: p.ct, z: p.z }
    const etag = await store.put(cred.vault, payload, cred.tokenHash, cur ? { etag: cur.etag } : { create: true })
    if (!etag) return json({ error: "Changed on another device" }, 409)
    return json({ etag })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Sync storage unavailable" }, 503)
  }
}
