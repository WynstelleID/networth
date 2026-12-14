"use client"

import { MadeBy } from "@/components/made-by"
import { useRef, useState } from "react"
import { Database, Download, FileSpreadsheet, LineChart, Palette, Plus, RefreshCw, Smartphone, Upload, X } from "lucide-react"
import { useTheme } from "next-themes"
import { toast } from "sonner"
import { AmountInput, Field } from "@/components/form-fields"
import { PageHeader } from "@/components/page-header"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { SyncCard } from "@/components/sync/sync-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
import { formatDateTime, formatIDR, todayKey } from "@/lib/format"
import { hydrate, resetAll } from "@/store/actions"
import { useAppDispatch, useAppSelector, useAppStore } from "@/store/hooks"
import { downloadText, transactionsCsv } from "@/lib/csv"
import { parseBackup, type PersistedState, toBackup } from "@/store/persist"
import { addTrackedCoin, fetchPrices, removeTrackedCoin, setManualGold, setManualUsdIdr } from "@/store/slices/pricesSlice"
import { setAutoAdjustBalance, setGoldValuation, toggleHideBalances } from "@/store/slices/settingsSlice"

export function SettingsView() {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const settings = useAppSelector((s) => s.settings)
  const prices = useAppSelector((s) => s.prices)
  const counts = {
    assets: useAppSelector((s) => s.assets.items.length),
    tx: useAppSelector((s) => s.transactions.items.length),
  }
  const { theme, setTheme } = useTheme()
  const fileRef = useRef<HTMLInputElement>(null)
  const [pendingImport, setPendingImport] = useState<Partial<PersistedState> | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [coin, setCoin] = useState("")

  function exportJson() {
    const data = toBackup(store.getState())
    const blob = new Blob([JSON.stringify({ ...data, exportedAt: new Date().toISOString() }, null, 2)], {
      type: "application/json",
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `networth-backup-${todayKey()}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast.success("Backup downloaded")
  }

  function exportCsv() {
    const { transactions, assets } = store.getState()
    downloadText(`networth-transactions-${todayKey()}.csv`, transactionsCsv(transactions.items, assets.items))
    toast.success("Transactions exported")
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    try {
      setPendingImport(parseBackup(await file.text()))
    } catch (err) {
      toast.error(`Import failed. ${err instanceof Error ? err.message : "File is not valid JSON."}`)
    }
  }

  function confirmImport() {
    if (!pendingImport) return
    dispatch(hydrate(pendingImport))
    setPendingImport(null)
    toast.success("Backup restored")
  }

  async function refresh() {
    const res = await dispatch(fetchPrices({ force: true }))
    if (fetchPrices.rejected.match(res)) toast.error(`Prices not updated. ${res.error.message ?? ""}`)
    else toast.success("Prices updated")
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <PageHeader eyebrow="Pengaturan" title="Settings" />

      <Card className="animate-rise" style={{ "--i": 1 } as React.CSSProperties}>
        <CardHeader>
          <SectionTitle icon={Palette}>Display</SectionTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <SettingRow label="Theme" description="Follows your device unless you pick one.">
            <Select value={theme} onValueChange={setTheme}>
              <SelectTrigger className="h-11 w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="end">
                <SelectItem value="system">System</SelectItem>
                <SelectItem value="light">Light</SelectItem>
                <SelectItem value="dark">Dark</SelectItem>
              </SelectContent>
            </Select>
          </SettingRow>
          <Separator />
          <SettingRow label="Hide balances" description="Masks every amount. Useful in public.">
            <Switch checked={settings.hideBalances} onCheckedChange={() => dispatch(toggleHideBalances())} />
          </SettingRow>
          <Separator />
          <SettingRow label="Update balances from transactions" description="Default for new income and expense entries.">
            <Switch checked={settings.autoAdjustBalance} onCheckedChange={(v) => dispatch(setAutoAdjustBalance(v))} />
          </SettingRow>
        </CardContent>
      </Card>

      <SyncCard style={{ "--i": 2 } as React.CSSProperties} />

      <Card className="animate-rise" style={{ "--i": 3 } as React.CSSProperties}>
        <CardHeader>
          <SectionTitle icon={LineChart}>Prices</SectionTitle>
          <CardDescription>
            Fetched automatically once every 24 hours.{" "}
            {prices.lastUpdated ? `Last update ${formatDateTime(prices.lastUpdated)}.` : "Not fetched yet."}
            {prices.error && <span className="block text-negative">Last attempt: {prices.error}</span>}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <Button variant="outline" className="h-11 rounded-xl" onClick={refresh} disabled={prices.status === "loading"}>
            <RefreshCw className={cn(prices.status === "loading" && "animate-spin")} /> Refresh prices
          </Button>

          <SettingRow label="Gold valuation" description="Buyback is what a dealer pays you today.">
            <Select value={settings.goldValuation} onValueChange={(v) => dispatch(setGoldValuation(v as "buyback" | "sell"))}>
              <SelectTrigger className="h-11 w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="end">
                <SelectItem value="buyback">Buyback</SelectItem>
                <SelectItem value="sell">Sell price</SelectItem>
              </SelectContent>
            </Select>
          </SettingRow>

          <div className="grid gap-3 sm:grid-cols-3">
            {(["antam", "ubs", "galeri24"] as const).map((b) => (
              <AmountInput
                key={b}
                label={`${b === "galeri24" ? "Galeri 24" : b.toUpperCase().replace("ANTAM", "Antam")} per gram`}
                value={prices.manual.gold[b]}
                onChange={(v) => dispatch(setManualGold({ brand: b, value: v }))}
                hint={
                  prices.gold[b]
                    ? `Market: ${formatIDR(prices.gold[b]![settings.goldValuation])}`
                    : "No market price. Enter one to value this brand."
                }
              />
            ))}
          </div>
          <AmountInput
            label="USD to IDR rate"
            value={prices.manual.usdIdr}
            onChange={(v) => dispatch(setManualUsdIdr(v))}
            hint={prices.usdIdr ? `Market: ${formatIDR(prices.usdIdr)}. Leave empty to use it.` : "Used for US stocks."}
          />

          <Field label="Tracked coins" hint="CoinGecko IDs. Coins you hold are always tracked.">
            <div className="flex flex-wrap gap-1.5">
              {prices.trackedCoins.map((c) => (
                <Badge key={c} variant="secondary" className="h-8 gap-1.5 rounded-full pr-1 pl-3 font-mono">
                  {c}
                  {prices.crypto[c] && <span className="font-sans text-muted-foreground">{formatIDR(prices.crypto[c].idr)}</span>}
                  <button
                    aria-label={`Stop tracking ${c}`}
                    onClick={() => dispatch(removeTrackedCoin(c))}
                    className="-my-1 flex size-6 items-center justify-center rounded-full hover:bg-background"
                  >
                    <X className="size-3" aria-hidden />
                  </button>
                </Badge>
              ))}
            </div>
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (!/^[a-z0-9-]+$/.test(coin.trim())) return void toast.error("Use the CoinGecko ID, e.g. avalanche-2.")
                dispatch(addTrackedCoin(coin))
                setCoin("")
                void dispatch(fetchPrices({ force: true }))
              }}
            >
              <Input
                value={coin}
                onChange={(e) => setCoin(e.target.value.toLowerCase())}
                placeholder="e.g. avalanche-2"
                aria-label="CoinGecko ID to track"
                className="h-11 text-base md:text-sm"
              />
              <Button type="submit" variant="outline" className="h-11">
                <Plus /> Track
              </Button>
            </form>
          </Field>
        </CardContent>
      </Card>

      <Card className="animate-rise" style={{ "--i": 4 } as React.CSSProperties}>
        <CardHeader>
          <SectionTitle icon={Database}>Backup</SectionTitle>
          <CardDescription>
            Everything lives in this browser: {counts.assets} assets, {counts.tx} transactions. Export a file before clearing browser data
            or switching devices.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Button className="h-11 rounded-xl" onClick={exportJson}>
            <Download /> Export JSON
          </Button>
          <Button variant="outline" className="h-11 rounded-xl" onClick={() => fileRef.current?.click()}>
            <Upload /> Import JSON
          </Button>
          <Button variant="outline" className="col-span-2 h-11 rounded-xl sm:col-span-1" onClick={exportCsv} disabled={!counts.tx}>
            <FileSpreadsheet /> Export CSV
          </Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
          <Button variant="destructive" className="col-span-2 h-11 rounded-xl sm:ml-auto" onClick={() => setConfirmReset(true)}>
            Erase all data
          </Button>
        </CardContent>
      </Card>

      <InstallHint />
      <MadeBy className="pb-2 text-center" />

      <ResponsiveDialog
        open={!!pendingImport}
        onOpenChange={(o) => !o && setPendingImport(null)}
        title="Replace current data?"
        description={`The backup holds ${pendingImport?.assets?.items.length ?? 0} assets and ${pendingImport?.transactions?.items.length ?? 0} transactions. Restoring replaces everything on this device.`}
      >
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => setPendingImport(null)}>
            Keep current data
          </Button>
          <Button onClick={confirmImport}>Restore backup</Button>
        </div>
      </ResponsiveDialog>

      <ResponsiveDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Erase all data?"
        description="Deletes every asset, transaction, price, and snapshot on this device and turns off sync here. Synced copies on your other devices stay. This cannot be undone on this device, so export a backup first if you might need it."
      >
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => setConfirmReset(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              dispatch(resetAll())
              setConfirmReset(false)
              toast.success("All data erased")
            }}
          >
            Erase everything
          </Button>
        </div>
      </ResponsiveDialog>
    </div>
  )
}

function SectionTitle({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <CardTitle className="flex items-center gap-2.5">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary dark:bg-white/10 dark:text-foreground">
        <Icon className="size-4" aria-hidden />
      </span>
      {children}
    </CardTitle>
  )
}

function SettingRow({ label, description, children }: { label: string; description?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-medium">{label}</p>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      {children}
    </div>
  )
}

function InstallHint() {
  const [standalone] = useState(() => window.matchMedia("(display-mode: standalone)").matches)
  const [ios] = useState(() => /iPad|iPhone|iPod/.test(navigator.userAgent))
  if (standalone) return null
  return (
    <Card size="sm" className="animate-rise" style={{ "--i": 4 } as React.CSSProperties}>
      <CardContent className="flex gap-3 text-sm text-muted-foreground">
        <Smartphone className="mt-0.5 size-5 shrink-0 text-primary dark:text-foreground" aria-hidden />
        <p>
        <span className="font-medium text-foreground">Install as an app. </span>
        {ios
          ? "In Safari, tap Share, then Add to Home Screen."
          : "Use your browser's Install option in the address bar or menu. It works offline after the first visit."}
        </p>
      </CardContent>
    </Card>
  )
}
