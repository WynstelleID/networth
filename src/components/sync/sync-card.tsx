"use client"

import { useState } from "react"
import { Check, Copy, Link2, RefreshCw, Share2, Smartphone, Unlink } from "lucide-react"
import { toast } from "sonner"
import { Field } from "@/components/form-fields"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { QrCode } from "@/components/sync/qr-code"
import { syncLabel } from "@/components/sync/sync-status"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { generateSyncKey, parseSyncCode } from "@/lib/sync/crypto"
import { cn } from "@/lib/utils"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { disableSync, enableSync } from "@/store/slices/syncSlice"
import { runSync } from "@/store/sync"

const linkFor = (key: string) => `${window.location.origin}/link#${key}`

export function SyncCard({ style }: { style?: React.CSSProperties }) {
  const dispatch = useAppDispatch()
  const sync = useAppSelector((s) => s.sync)
  const [dialog, setDialog] = useState<"show" | "enter" | "off" | null>(null)
  const [code, setCode] = useState("")
  const [copied, setCopied] = useState(false)
  const [canShare] = useState(() => typeof navigator.share === "function")
  const on = !!sync.key

  function turnOn() {
    dispatch(enableSync(generateSyncKey()))
    setDialog("show")
    toast.success("Sync turned on. Link your other device next.")
  }

  function link(e: React.FormEvent) {
    e.preventDefault()
    const key = parseSyncCode(code)
    if (!key) return void toast.error("That isn't a valid sync link or code. Copy it again from your other device.")
    dispatch(enableSync(key))
    setDialog(null)
    setCode("")
    toast.success("Device linked. Merging data from your other device.")
  }

  async function copy() {
    if (!sync.key) return
    await navigator.clipboard.writeText(linkFor(sync.key))
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  async function share() {
    if (!sync.key) return
    try {
      await navigator.share({ title: "Link Networth", text: "Open this on your other device to sync Networth.", url: linkFor(sync.key) })
    } catch {
      // Share sheet dismissed.
    }
  }

  return (
    <Card id="sync" className="animate-rise scroll-mt-24" style={style}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary dark:bg-white/10 dark:text-foreground">
            <Smartphone className="size-4" aria-hidden />
          </span>
          Sync devices
        </CardTitle>
        <CardDescription>
          Use your phone and laptop with the same data. Everything is encrypted on this device before upload, so the server can&apos;t read
          it.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {on ? (
          <>
            <div
              role="status"
              className={cn(
                "flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm",
                sync.status === "error" && "border-negative/40 text-negative",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "size-2 shrink-0 rounded-full",
                  sync.status === "idle" && (sync.lastSyncedAt ? "bg-positive" : "bg-muted-foreground"),
                  sync.status === "syncing" && "animate-pulse bg-primary",
                  (sync.status === "error" || sync.status === "offline") && "bg-negative",
                )}
              />
              <span className="min-w-0 flex-1">{syncLabel(sync)}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <Button
                variant="outline"
                className="h-11 rounded-xl"
                onClick={() => void dispatch(runSync())}
                disabled={sync.status === "syncing"}
              >
                <RefreshCw className={cn(sync.status === "syncing" && "animate-spin")} aria-hidden /> Sync now
              </Button>
              <Button className="h-11 rounded-xl" onClick={() => setDialog("show")}>
                <Link2 aria-hidden /> Link a device
              </Button>
              <Button
                variant="ghost"
                className="col-span-2 h-11 rounded-xl text-muted-foreground sm:ml-auto"
                onClick={() => setDialog("off")}
              >
                <Unlink aria-hidden /> Turn off on this device
              </Button>
            </div>
          </>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:flex">
            <Button className="h-11 rounded-xl" onClick={turnOn}>
              Turn on sync
            </Button>
            <Button variant="outline" className="h-11 rounded-xl" onClick={() => setDialog("enter")}>
              <Link2 aria-hidden /> I have a sync link
            </Button>
          </div>
        )}
      </CardContent>

      <ResponsiveDialog
        open={dialog === "show" && on}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Link another device"
        description="Scan with your phone camera, or send the link to your laptop. Anyone with this link can read your data, so only share it with yourself."
      >
        {sync.key && (
          <div className="grid gap-4">
            <div className="mx-auto w-full max-w-56 overflow-hidden rounded-2xl border bg-white p-2">
              <QrCode value={linkFor(sync.key)} label="Sync link QR code" className="block w-full" />
            </div>
            <Field label="Sync link">
              <div className="flex gap-2">
                <Input
                  readOnly
                  value={linkFor(sync.key)}
                  aria-label="Sync link"
                  className="h-11 font-mono text-xs"
                  onFocus={(e) => e.currentTarget.select()}
                />
                <Button variant="outline" className="h-11 shrink-0" onClick={copy} aria-label="Copy sync link">
                  {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                </Button>
              </div>
            </Field>
            {canShare && (
              <Button variant="outline" className="h-11 rounded-xl" onClick={share}>
                <Share2 aria-hidden /> Send link to my other device
              </Button>
            )}
          </div>
        )}
      </ResponsiveDialog>

      <ResponsiveDialog
        open={dialog === "enter"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Link this device"
        description="Paste the sync link from your other device (Settings → Sync devices → Link a device). Data on both devices is merged."
      >
        <form onSubmit={link} className="grid gap-4">
          <Field label="Sync link or code">
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="https://…/link#…"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              className="h-11 font-mono text-base md:text-sm"
              autoFocus
            />
          </Field>
          <Button type="submit" className="h-11 rounded-xl">
            Link device
          </Button>
        </form>
      </ResponsiveDialog>

      <ResponsiveDialog
        open={dialog === "off"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Turn off sync on this device?"
        description="Your data stays here and on your other devices. This device stops sending and receiving changes. You can link it again later with the sync link."
      >
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" className="h-11" onClick={() => setDialog(null)}>
            Keep syncing
          </Button>
          <Button
            variant="destructive"
            className="h-11"
            onClick={() => {
              dispatch(disableSync())
              setDialog(null)
              toast.success("Sync turned off on this device")
            }}
          >
            Turn off sync
          </Button>
        </div>
      </ResponsiveDialog>
    </Card>
  )
}
