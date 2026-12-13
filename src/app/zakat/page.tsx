import type { Metadata } from "next"
import { HydrationGate } from "@/components/hydration-gate"
import { ZakatView } from "@/components/zakat/zakat-view"

export const metadata: Metadata = { title: "Zakat" }

export default function ZakatPage() {
  return (
    <HydrationGate>
      <ZakatView />
    </HydrationGate>
  )
}
