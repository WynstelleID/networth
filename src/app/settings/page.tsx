import type { Metadata } from "next"
import { HydrationGate } from "@/components/hydration-gate"
import { SettingsView } from "@/components/settings/settings-view"

export const metadata: Metadata = { title: "Settings" }

export default function SettingsPage() {
  return (
    <HydrationGate>
      <SettingsView />
    </HydrationGate>
  )
}
