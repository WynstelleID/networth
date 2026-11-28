"use client"

import { Skeleton } from "@/components/ui/skeleton"
import { useAppSelector } from "@/store/hooks"

/**
 * Renders a skeleton until the store has loaded from localStorage, so no client-only data reaches the
 * server render. Lives inside each page segment (not the root layout) so Next.js still renders the
 * segment and can validate instant navigation.
 */
export function HydrationGate({ children }: { children: React.ReactNode }) {
  const hydrated = useAppSelector((s) => s.app.hydrated)
  return hydrated ? children : <PageSkeleton />
}

function PageSkeleton() {
  return (
    <div className="space-y-4" aria-busy aria-label="Loading">
      <Skeleton className="h-48 w-full rounded-3xl" />
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </div>
      <Skeleton className="h-64 w-full rounded-2xl" />
    </div>
  )
}
