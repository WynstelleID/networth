import { createAction } from "@reduxjs/toolkit"
import type { SyncData } from "@/lib/sync/types"
import type { PersistedState } from "./persist"

export const hydrate = createAction<Partial<PersistedState> | null>("app/hydrate")
export const resetAll = createAction("app/reset")
/** Replaces synced data with the result of merging this device and the server. */
export const applyMerged = createAction<SyncData>("sync/applyMerged")
