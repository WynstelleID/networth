import { createHash } from "node:crypto"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import path from "node:path"
import { getStore } from "@netlify/blobs"

export interface StoredVault {
  data: unknown
  tokenHash: string
  etag: string
}

export interface SyncStore {
  get(vault: string): Promise<StoredVault | null>
  /** Conditional write. Returns the new etag, or null when the condition failed (someone else wrote first). */
  put(vault: string, data: unknown, tokenHash: string, cond: { etag: string } | { create: true }): Promise<string | null>
}

export type Backend = "upstash" | "netlify" | "file"

export class StorageTimeoutError extends Error {}

type Fetch = typeof globalThis.fetch

/** Next.js patches global fetch for its data cache; storage clients use the plain one. */
export function rawFetch(): Fetch {
  const f = globalThis.fetch as Fetch & { _nextOriginalFetch?: Fetch }
  return f._nextOriginalFetch ?? f
}

const withTimeout = <T,>(p: Promise<T>, ms: number, what: string) =>
  Promise.race([
    p,
    new Promise<never>((_, reject) => setTimeout(() => reject(new StorageTimeoutError(`${what} timed out after ${ms / 1000}s`)), ms)),
  ])

const newEtag = (body: string) => `"${createHash("sha1").update(body + Date.now() + Math.random()).digest("hex")}"`

// ---------- Upstash Redis (REST, no SDK) ----------

function upstashEnv() {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN
  return url && token ? { url: url.replace(/\/$/, ""), token } : null
}

/** Writes only when the stored etag still matches (or the key is absent for a create), in one atomic step. */
const CAS_SCRIPT = `
local cur = redis.call('GET', KEYS[1])
if ARGV[1] == '' then
  if cur then return 0 end
else
  if not cur then return 0 end
  local ok, obj = pcall(cjson.decode, cur)
  if not ok or obj.etag ~= ARGV[1] then return 0 end
end
redis.call('SET', KEYS[1], ARGV[2])
return 1`

function upstashStore(env: { url: string; token: string }): SyncStore {
  const cmd = async (args: (string | number)[]) => {
    const res = await withTimeout(
      rawFetch()(env.url, {
        method: "POST",
        headers: { authorization: `Bearer ${env.token}`, "content-type": "application/json" },
        body: JSON.stringify(args),
        cache: "no-store",
      }),
      8000,
      "Upstash request",
    )
    const json = (await res.json().catch(() => ({}))) as { result?: unknown; error?: string }
    if (!res.ok || json.error) throw new Error(`Upstash ${res.status}: ${json.error ?? "request failed"}`)
    return json.result
  }
  const key = (vault: string) => `networth:vault:${vault}`
  return {
    async get(vault) {
      const raw = await cmd(["GET", key(vault)])
      return typeof raw === "string" ? (JSON.parse(raw) as StoredVault) : null
    },
    async put(vault, data, tokenHash, cond) {
      const body = JSON.stringify(data)
      const etag = newEtag(body)
      const record = JSON.stringify({ data, tokenHash, etag })
      const ok = await cmd(["EVAL", CAS_SCRIPT, 1, key(vault), "create" in cond ? "" : cond.etag, record])
      return ok === 1 ? etag : null
    },
  }
}

// ---------- Netlify Blobs ----------

/**
 * The Blobs client silently retries 5xx and 429 responses with 5 s pauses, so a failing backend looks like a
 * hang. This fetch wrapper remembers the last response so a timeout can say what the server actually returned.
 */
function recordingFetch() {
  const seen: { status?: number; body?: string } = {}
  const base = rawFetch()
  const fetch: Fetch = async (input, init) => {
    const res = await base(input, init)
    seen.status = res.status
    if (res.status >= 400) seen.body = (await res.clone().text().catch(() => "")).slice(0, 160)
    return res
  }
  return { fetch, seen }
}

function netlifyStore(): SyncStore {
  const { fetch, seen } = recordingFetch()
  const store = getStore({ name: "networth-sync", fetch })
  const explain = async <T,>(p: Promise<T>, ms: number, what: string) => {
    try {
      return await withTimeout(p, ms, what)
    } catch (e) {
      if (e instanceof StorageTimeoutError && seen.status)
        throw new StorageTimeoutError(`${e.message}. Netlify Blobs answered ${seen.status}${seen.body ? `: ${seen.body}` : ""}`)
      throw e
    }
  }
  return {
    async get(vault) {
      const hit = await explain(store.getWithMetadata(vault, { type: "json", consistency: "strong" }), 7000, "Blobs read")
      if (!hit?.etag) return null
      return { data: hit.data, tokenHash: String(hit.metadata.tokenHash ?? ""), etag: hit.etag }
    },
    async put(vault, data, tokenHash, cond) {
      const res = await explain(
        store.setJSON(vault, data, {
          metadata: { tokenHash, updatedAt: Date.now() },
          ...("create" in cond ? { onlyIfNew: true } : { onlyIfMatch: cond.etag }),
        }),
        8000,
        "Blobs write",
      )
      return res.modified ? (res.etag ?? null) : null
    },
  }
}

// ---------- Local file (dev fallback) ----------

/** Local development fallback (`next dev` / `next start` outside Netlify). Single process only. */
function fileStore(): SyncStore {
  const dir = process.env.SYNC_FILE_DIR ?? path.join(process.cwd(), ".data", "sync")
  const file = (vault: string) => path.join(dir, `${vault}.json`)
  const read = async (vault: string) => {
    try {
      return JSON.parse(await readFile(file(vault), "utf8")) as StoredVault
    } catch {
      return null
    }
  }
  return {
    get: read,
    async put(vault, data, tokenHash, cond) {
      const cur = await read(vault)
      if ("create" in cond ? cur : cur?.etag !== cond.etag) return null
      const etag = newEtag(JSON.stringify(data))
      await mkdir(dir, { recursive: true })
      const tmp = `${file(vault)}.${process.pid}.tmp`
      await writeFile(tmp, JSON.stringify({ data, tokenHash, etag }))
      await rename(tmp, file(vault))
      return etag
    },
  }
}

// ---------- Selection ----------

/** Upstash when configured, else Netlify Blobs when running on Netlify, else a local file. */
export function syncStore(): { store: SyncStore; backend: Backend } {
  const up = upstashEnv()
  if (up) return { store: upstashStore(up), backend: "upstash" }
  try {
    return { store: netlifyStore(), backend: "netlify" }
  } catch (e) {
    if ((e as Error)?.name !== "MissingBlobsEnvironmentError") throw e
    return { store: fileStore(), backend: "file" }
  }
}

// ---------- Diagnostics (/api/sync/health) ----------

async function timed(fn: () => Promise<Record<string, unknown>>, ms = 5000) {
  const t0 = Date.now()
  try {
    return { ok: true, ms: Date.now() - t0, ...(await withTimeout(fn(), ms, "probe")), took: Date.now() - t0 }
  } catch (e) {
    return { ok: false, ms: Date.now() - t0, error: `${(e as Error).name}: ${(e as Error).message}`.slice(0, 300) }
  }
}

/**
 * Read-only probes. For Blobs, calls the edge endpoints directly (no client retries) for a key that never exists,
 * so the real status and error text show up. Reports hosts, statuses and short bodies only, never tokens.
 */
export async function probeStorage() {
  const { store, backend } = syncStore()
  const viaStore = await timed(async () => ({ found: !!(await store.get("0".repeat(32))) }), 9000)
  if (backend !== "netlify") return { backend, viaStore }

  let ctx: { edgeURL?: string; uncachedEdgeURL?: string; siteID?: string; token?: string; primaryRegion?: string } = {}
  try {
    ctx = JSON.parse(Buffer.from(process.env.NETLIFY_BLOBS_CONTEXT ?? "", "base64").toString("utf8"))
  } catch {}
  const direct = (base: string | undefined, withRegion: boolean) => async () => {
    if (!base || !ctx.siteID || !ctx.token) throw new Error("context incomplete")
    const p = `${withRegion ? "/region:us-east-2" : ""}/${ctx.siteID}/networth-sync/health-probe`
    const res = await rawFetch()(new URL(p, base), { headers: { authorization: `Bearer ${ctx.token}` }, cache: "no-store" })
    return { status: res.status, body: (await res.text()).slice(0, 160) }
  }
  const [edgeRegion, edgePlain, uncachedRegion] = await Promise.all([
    timed(direct(ctx.edgeURL, true)),
    timed(direct(ctx.edgeURL, false)),
    timed(direct(ctx.uncachedEdgeURL, true)),
  ])
  return {
    backend,
    hosts: {
      edge: ctx.edgeURL ? new URL(ctx.edgeURL).host : null,
      uncached: ctx.uncachedEdgeURL ? new URL(ctx.uncachedEdgeURL).host : null,
      region: ctx.primaryRegion ?? null,
      hasSite: !!ctx.siteID,
      hasToken: !!ctx.token,
    },
    viaStore,
    edgeRegion,
    edgePlain,
    uncachedRegion,
  }
}
