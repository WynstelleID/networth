import type { Metadata } from "next"
import { HydrationGate } from "@/components/hydration-gate"
import { TransactionsView } from "@/components/transactions/transactions-view"

export const metadata: Metadata = { title: "Cash flow" }

export default function TransactionsPage() {
  return (
    <HydrationGate>
      <TransactionsView />
    </HydrationGate>
  )
}
