import type { Metadata } from "next"
import { Suspense } from "react"
import { HoldingView } from "@/components/assets/holding-view"
import { HydrationGate } from "@/components/hydration-gate"

export const metadata: Metadata = { title: "Asset" }

/** Asset ids live only in the browser, so the id comes from the query string instead of a prerendered path. */
export default function AssetPage() {
  return (
    <HydrationGate>
      <Suspense>
        <HoldingView />
      </Suspense>
    </HydrationGate>
  )
}
