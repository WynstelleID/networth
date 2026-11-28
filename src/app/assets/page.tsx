import type { Metadata } from "next"
import { HydrationGate } from "@/components/hydration-gate"
import { AssetsView } from "@/components/assets/assets-view"

export const metadata: Metadata = { title: "Assets" }

export default function AssetsPage() {
  return (
    <HydrationGate>
      <AssetsView />
    </HydrationGate>
  )
}
