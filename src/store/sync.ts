import { decryptSyncData, deriveVault, encryptSyncData } from "@/lib/sync/crypto"
import { mergeSyncData, sameSyncData } from "@/lib/sync/merge"
import type { EncryptedPayload, SyncData } from "@/lib/sync/types"
import { applyMerged } from "./actions"
import type { AppThunk, RootState } from "./index"
import { syncFailed, syncStarted, syncSucceeded } from "./slices/syncSlice"

export function selectSyncData(s: RootState): SyncData {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { status, error, ...prices } = s.prices
  return {
    v: 1,
    assets: s.assets.items,
    transactions: s.transactions.items,
    recurring: s.recurring.items,
    goals: s.goals.items,
    tombstones: s.sync.tombstones,
    snapshots: s.history.snapshots,
    prices,
    settings: {
      goldValuation: s.settings.goldValuation,
      autoAdjustBalance: s.settings.autoAdjustBalance,
      budgets: s.settings.budgets,
      updatedAt: s.settings.updatedAt,
    },
  }
}

class SyncHttpError extends Error {}

async function request(method: "GET" | "PUT", vault: string, token: string, body?: unknown) {
  const res = await fetch("/api/sync", {
    method,
    cache: "no-store",
    headers: { "x-vault": vault, "x-token": token, ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = (await res.json().catch(() => ({}))) as { payload?: EncryptedPayload | null; etag?: string | null; error?: string }
  if (!res.ok && res.status !== 409) throw new SyncHttpError(json.error ?? `Sync server responded ${res.status}`)
  return { status: res.status, ...json }
}

/**
 * Pull, merge, push. Optimistic concurrency: the server rejects a write if another device wrote since our read
 * (409), so we read and merge again. Two retries cover any realistic phone/laptop race.
 */
export const runSync =
  (): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    const { key, status } = getState().sync
    if (!key || status === "syncing") return
    if (typeof navigator !== "undefined" && !navigator.onLine)
      return void dispatch(syncFailed({ offline: true, message: "Offline. Changes will sync when you're back online." }))

    dispatch(syncStarted())
    try {
      const { vault, token } = await deriveVault(key)
      for (let attempt = 0; attempt < 3; attempt++) {
        const pulled = await request("GET", vault, token)
        const remote = pulled.payload ? await decryptSyncData(pulled.payload, key) : null
        const local = selectSyncData(getState())
        const merged = mergeSyncData(local, remote ?? local)
        if (!sameSyncData(merged, mergeSyncData(local, local))) dispatch(applyMerged(merged))
        if (remote && sameSyncData(merged, mergeSyncData(remote, remote))) break

        const pushed = await request("PUT", vault, token, {
          payload: await encryptSyncData(merged, key),
          etag: pulled.etag ?? null,
        })
        if (pushed.status !== 409) break
        if (attempt === 2) throw new Error("Another device kept writing at the same time. Try again.")
      }
      dispatch(syncSucceeded(Date.now()))
    } catch (e) {
      const offline = !(e instanceof SyncHttpError) && e instanceof TypeError
      dispatch(
        syncFailed({
          offline,
          message: offline ? "Can't reach the sync server. Will retry." : e instanceof Error ? e.message : "Sync failed",
        }),
      )
    }
  }
