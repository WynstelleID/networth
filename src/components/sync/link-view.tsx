"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { AlertTriangle, Link2, ShieldCheck } from "lucide-react"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { parseSyncCode } from "@/lib/sync/crypto"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { enableSync } from "@/store/slices/syncSlice"

/** Landing page for the sync link. The code sits in the URL hash, which browsers never send to the server. */
export function LinkView() {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const current = useAppSelector((s) => s.sync.key)
  const [key] = useState(() => parseSyncCode(window.location.hash.slice(1)))
  // Drop the secret from the address bar and history once read.
  useEffect(() => window.history.replaceState(null, "", window.location.pathname), [])

  if (!key)
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Sync" title="Link not valid" />
        <Card>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p>This link has no valid sync code. Open Settings → Sync devices → Link a device on your other device and copy the link again.</p>
            <Button asChild className="h-11 rounded-xl">
              <Link href="/settings#sync">Go to Settings</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )

  const same = current === key
  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Sync" title="Link this device" />
      <Card>
        <CardContent className="space-y-4">
          <p className="flex gap-3 text-sm">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-positive" aria-hidden />
            {same
              ? "This device is already linked with this code."
              : "This device will share data with your other device. Data on both is merged, and nothing is deleted."}
          </p>
          {current && !same && (
            <p className="flex gap-3 rounded-xl border border-negative/30 bg-negative/8 p-3 text-sm">
              <AlertTriangle className="mt-0.5 size-5 shrink-0 text-negative" aria-hidden />
              This device already syncs with a different code. Linking switches it to this one.
            </p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              className="h-11 rounded-xl"
              onClick={() => {
                if (!same) dispatch(enableSync(key))
                router.replace("/")
              }}
            >
              <Link2 aria-hidden /> {same ? "Open app" : "Link device"}
            </Button>
            <Button asChild variant="outline" className="h-11 rounded-xl">
              <Link href="/">Cancel</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
