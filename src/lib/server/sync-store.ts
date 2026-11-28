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
  const store = getStore("networth-sync")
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

/** Read-only probe of a key that never exists. Reports which read modes respond, for /api/sync/health. */
export async function probeBlobs() {
  const probe = async (consistency: "strong" | "eventual") => {
    const t0 = Date.now()
    try {
      await withTimeout(getStore("networth-sync").get("health-probe", { consistency }), 6000, `${consistency} read`)
      return { ok: true, ms: Date.now() - t0 }
    } catch (e) {
      return { ok: false, ms: Date.now() - t0, error: `${(e as Error).name}: ${(e as Error).message}`.slice(0, 300) }
    }
  }
  const [eventual, strong] = await Promise.all([probe("eventual"), probe("strong")])
  return { eventual, strong }
}
