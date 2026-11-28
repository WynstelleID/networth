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

function netlifyStore(): SyncStore {
  const store = getStore({ name: "networth-sync", consistency: "strong" })
  return {
    async get(vault) {
      const hit = await store.getWithMetadata(vault, { type: "json" })
      if (!hit?.etag) return null
      return { data: hit.data, tokenHash: String(hit.metadata.tokenHash ?? ""), etag: hit.etag }
    },
    async put(vault, data, tokenHash, cond) {
      const res = await store.setJSON(vault, data, {
        metadata: { tokenHash, updatedAt: Date.now() },
        ...("create" in cond ? { onlyIfNew: true } : { onlyIfMatch: cond.etag }),
      })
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

let cached: SyncStore | null = null

export function syncStore(): SyncStore {
  if (cached) return cached
  try {
    cached = netlifyStore()
  } catch (e) {
    if ((e as Error)?.name !== "MissingBlobsEnvironmentError") throw e
    cached = fileStore()
  }
  return cached
}
