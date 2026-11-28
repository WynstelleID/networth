import { HydrationGate } from "@/components/hydration-gate"
import { Dashboard } from "@/components/dashboard/dashboard"

export default function Home() {
  return (
    <HydrationGate>
      <Dashboard />
    </HydrationGate>
  )
}
