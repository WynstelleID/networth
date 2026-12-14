import type { Metadata } from "next"
import { HydrationGate } from "@/components/hydration-gate"
import { ReturnsView } from "@/components/returns/returns-view"

export const metadata: Metadata = { title: "Investment returns" }

export default function ReturnsPage() {
  return (
    <HydrationGate>
      <ReturnsView />
    </HydrationGate>
  )
}
