import type { SyncData, Tombstones } from "./types"

const stamp = (x: { updatedAt?: number; createdAt?: number }) => x.updatedAt ?? x.createdAt ?? 0

function mergeTombs(a: Record<string, number>, b: Record<string, number>) {
  const out = { ...a }
  for (const [id, t] of Object.entries(b)) out[id] = Math.max(out[id] ?? 0, t)
  return out
}

/** Per record, the newer edit wins. A deletion wins unless the record was edited after it. */
function mergeRecords<T extends { id: string; updatedAt?: number; createdAt?: number }>(
  a: T[],
  b: T[],
  tombs: Record<string, number>,
): T[] {
  const byId = new Map<string, T>()
  for (const item of [...a, ...b]) {
    const cur = byId.get(item.id)
    if (!cur || stamp(item) > stamp(cur)) byId.set(item.id, item)
  }
  return [...byId.values()]
    .filter((x) => (tombs[x.id] ?? -1) < stamp(x))
    .sort((x, y) => (x.createdAt ?? 0) - (y.createdAt ?? 0) || x.id.localeCompare(y.id))
}

function pruneTombs(tombs: Record<string, number>, ids: Set<string>) {
  // Keep tombstones only for ids that are actually gone; a later edit resurrected the rest.
  return Object.fromEntries(Object.entries(tombs).filter(([id]) => !ids.has(id)))
}

export function mergeSyncData(local: SyncData, remote: SyncData): SyncData {
  const tAssets = mergeTombs(local.tombstones.assets, remote.tombstones.assets)
  const tTx = mergeTombs(local.tombstones.transactions, remote.tombstones.transactions)
  const assets = mergeRecords(local.assets, remote.assets, tAssets)
  const transactions = mergeRecords(local.transactions, remote.transactions, tTx)
  const tRec = mergeTombs(local.tombstones.recurring ?? {}, remote.tombstones.recurring ?? {})
  const recurring = mergeRecords(local.recurring ?? [], remote.recurring ?? [], tRec)
  const tGoals = mergeTombs(local.tombstones.goals ?? {}, remote.tombstones.goals ?? {})
  const goals = mergeRecords(local.goals ?? [], remote.goals ?? [], tGoals)

  const snaps = new Map<string, SyncData["snapshots"][number]>()
  for (const s of [...local.snapshots, ...remote.snapshots]) {
    const cur = snaps.get(s.date)
    if (!cur || (s.updatedAt ?? 0) > (cur.updatedAt ?? 0)) snaps.set(s.date, s)
  }

  const priceStamp = (p: SyncData["prices"]) => p.updatedAt ?? p.lastUpdated ?? 0
  const tombstones: Tombstones = {
    assets: pruneTombs(tAssets, new Set(assets.map((a) => a.id))),
    transactions: pruneTombs(tTx, new Set(transactions.map((t) => t.id))),
    recurring: pruneTombs(tRec, new Set(recurring.map((r) => r.id))),
    goals: pruneTombs(tGoals, new Set(goals.map((g) => g.id))),
  }

  return {
    v: 1,
    assets,
    transactions,
    recurring,
    goals,
    tombstones,
    snapshots: [...snaps.values()].sort((a, b) => a.date.localeCompare(b.date)),
    prices: priceStamp(remote.prices) > priceStamp(local.prices) ? remote.prices : local.prices,
    settings: (remote.settings.updatedAt ?? 0) > (local.settings.updatedAt ?? 0) ? remote.settings : local.settings,
  }
}

/** Stable comparison of two payloads (both should come out of mergeSyncData). */
export const sameSyncData = (a: SyncData, b: SyncData) => JSON.stringify(a) === JSON.stringify(b)
