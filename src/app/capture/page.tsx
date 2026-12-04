import type { Metadata } from "next"
import { CaptureView } from "@/components/capture-view"
import { HydrationGate } from "@/components/hydration-gate"

export const metadata: Metadata = { title: "Record receipt" }

export default function CapturePage() {
  return (
    <HydrationGate>
      <CaptureView />
    </HydrationGate>
  )
}
