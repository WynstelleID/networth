import type { Metadata } from "next"
import { HydrationGate } from "@/components/hydration-gate"
import { LinkView } from "@/components/sync/link-view"

export const metadata: Metadata = { title: "Link device", robots: { index: false } }

export default function LinkPage() {
  return (
    <HydrationGate>
      <LinkView />
    </HydrationGate>
  )
}
