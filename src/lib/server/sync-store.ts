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

export class StorageTimeoutError extends Error {}

type Fetch = typeof globalThis.fetch

/** Next.js patches global fetch for its data cache; the Blobs client needs the plain one. */
export function rawFetch(): Fetch {
  const f = globalThis.fetch as Fetch & { _nextOriginalFetch?: Fetch }
  return f._nextOriginalFetch ?? f
}

const blobs = (fetch: Fetch = rawFetch()) => getStore({ name: "networth-sync", fetch })

const withTimeout = <T,>(p: Promise<T>, ms: number, what: string) =>
  Promise.race([
    p,
    new Promise<never>((_, reject) => setTimeout(() => reject(new StorageTimeoutError(`${what} timed out after ${ms / 1000}s`)), ms)),
  ])

/**
 * Created per request: Netlify injects Blobs credentials for each invocation, so a store cached across
 * requests can carry a stale context. Reads try strong consistency first and fall back to the edge cache.
 */
function netlifyStore(): SyncStore {
  const store = blobs()
  const read = async (vault: string, consistency: "strong" | "eventual") => {
    const hit = await withTimeout(store.getWithMetadata(vault, { type: "json", consistency }), 6000, `Blobs ${consistency} read`)
    if (!hit?.etag) return null
    return { data: hit.data, tokenHash: String(hit.metadata.tokenHash ?? ""), etag: hit.etag }
  }
  return {
    async get(vault) {
      try {
        return await read(vault, "strong")
      } catch (e) {
        if (!(e instanceof StorageTimeoutError)) throw e
        return read(vault, "eventual")
      }
    },
    async put(vault, data, tokenHash, cond) {
      const res = await withTimeout(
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
      const body = JSON.stringify(data)
      const etag = `"${createHash("sha1").update(body + Date.now()).digest("hex")}"`
      await mkdir(dir, { recursive: true })
      const tmp = `${file(vault)}.${process.pid}.tmp`
      await writeFile(tmp, JSON.stringify({ data, tokenHash, etag }))
      await rename(tmp, file(vault))
      return etag
    },
  }
}

let backend: "netlify" | "file" | null = null

export function syncBackend() {
  return backend
}

export function syncStore(): SyncStore {
  if (backend === "file") return fileStore()
  try {
    const store = netlifyStore()
    backend = "netlify"
    return store
  } catch (e) {
    if ((e as Error)?.name !== "MissingBlobsEnvironmentError") throw e
    backend = "file"
    return fileStore()
  }
}

async function timed(fn: () => Promise<unknown>, label: string) {
  const t0 = Date.now()
  try {
    const out = await withTimeout(fn(), 5000, label)
    return { ok: true, ms: Date.now() - t0, ...(typeof out === "object" && out ? out : {}) }
  } catch (e) {
    return { ok: false, ms: Date.now() - t0, error: `${(e as Error).name}: ${(e as Error).message}`.slice(0, 300) }
  }
}

/**
 * Read-only diagnostics for /api/sync/health: reads a key that never exists with the plain and the Next-patched
 * fetch, and pings the Blobs hosts directly. Reports host names and status codes only, never the token.
 */
export async function probeBlobs() {
  let ctx: { edgeURL?: string; uncachedEdgeURL?: string; primaryRegion?: string } = {}
  try {
    ctx = JSON.parse(Buffer.from(process.env.NETLIFY_BLOBS_CONTEXT ?? "", "base64").toString("utf8"))
  } catch {}
  const host = (u?: string) => (u ? new URL(u).host : null)
  const ping = (u?: string) => () =>
    u ? rawFetch()(u, { method: "HEAD", cache: "no-store" }).then((r) => ({ status: r.status })) : Promise.reject(new Error("no url"))

  const [rawEventual, rawStrong, patchedEventual, edge, uncachedEdge] = await Promise.all([
    timed(() => blobs().get("health-probe", { consistency: "eventual" }), "raw-fetch eventual read"),
    timed(() => blobs().get("health-probe", { consistency: "strong" }), "raw-fetch strong read"),
    timed(() => blobs(globalThis.fetch).get("health-probe", { consistency: "eventual" }), "patched-fetch eventual read"),
    timed(ping(ctx.edgeURL), "edge ping"),
    timed(ping(ctx.uncachedEdgeURL), "uncached edge ping"),
  ])
  return {
    hosts: { edge: host(ctx.edgeURL), uncachedEdge: host(ctx.uncachedEdgeURL), region: ctx.primaryRegion ?? null },
    fetchPatched: rawFetch() !== globalThis.fetch,
    rawEventual,
    rawStrong,
    patchedEventual,
    edge,
    uncachedEdge,
  }
}
