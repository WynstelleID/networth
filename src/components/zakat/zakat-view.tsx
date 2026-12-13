"use client"

import Link from "next/link"
import { useState } from "react"
import { ChevronRight, HandHeart, Info } from "lucide-react"
import { Money } from "@/components/money"
import { PageHeader } from "@/components/page-header"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { TransactionForm } from "@/components/transactions/transaction-form"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { formatIDR, formatPercent } from "@/lib/format"
import { cn } from "@/lib/utils"
import { computeZakat, NISAB_GRAMS, ZAKAT_GROUPS, ZAKAT_RATE, type ZakatGroup } from "@/lib/zakat"
import { useAppSelector } from "@/store/hooks"

function useZakat(include: ZakatGroup[] = ZAKAT_GROUPS.map((g) => g.id)) {
  const assets = useAppSelector((s) => s.assets.items)
  const prices = useAppSelector((s) => s.prices)
  const settings = useAppSelector((s) => s.settings)
  return computeZakat(assets, prices, settings, include)
}

export function ZakatView() {
  const [include, setInclude] = useState<ZakatGroup[]>(ZAKAT_GROUPS.map((g) => g.id))
  const [paying, setPaying] = useState(false)
  const z = useZakat(include)
  const progress = z.nisab ? Math.min(z.wealth / z.nisab, 1) : 0

  return (
    <div className="space-y-4 md:space-y-6">
      <PageHeader eyebrow="Zakat maal" title="Zakat">
        {ZAKAT_RATE * 100}% of zakatable wealth once it reaches the nisab of {NISAB_GRAMS} g gold.
      </PageHeader>

      <Card className="animate-rise" style={{ "--i": 1 } as React.CSSProperties}>
        <CardContent className="space-y-4">
          <div>
            <p className="label-mono text-muted-foreground">{z.liable ? "Zakat due" : "Below nisab"}</p>
            <Money value={z.due} className={cn("font-display mt-1 block text-4xl md:text-5xl", z.liable && "text-positive")} />
          </div>
          {z.nisab ? (
            <div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>
                  Wealth <Money value={z.wealth} compact />
                </span>
                <span>
                  Nisab <Money value={z.nisab} compact />
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted" role="presentation">
                <div className={cn("h-full rounded-full", z.liable ? "bg-positive" : "bg-primary")} style={{ width: `${progress * 100}%` }} />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {z.liable ? "Above nisab." : `${formatPercent(progress, 0)} of nisab.`} Gold at {formatIDR(z.goldPrice)}/g (Antam selling price).
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No gold price yet, so the nisab is unknown. Pull to refresh or refresh prices in Settings.</p>
          )}
          {z.liable && (
            <Button className="h-11 rounded-xl" onClick={() => setPaying(true)}>
              <HandHeart aria-hidden /> Record payment
            </Button>
          )}
        </CardContent>
      </Card>

      <Card className="animate-rise" style={{ "--i": 2 } as React.CSSProperties}>
        <CardHeader>
          <CardTitle>What counts</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {ZAKAT_GROUPS.map((g) => (
              <li key={g.id}>
                <label className="flex min-h-14 items-center justify-between gap-4 py-2">
                  <span className="text-sm">
                    {g.label}
                    <Money value={z.byGroup[g.id]} className="block text-xs text-muted-foreground" />
                  </span>
                  <Switch
                    checked={include.includes(g.id)}
                    onCheckedChange={(on) => setInclude((xs) => (on ? [...xs, g.id] : xs.filter((x) => x !== g.id)))}
                  />
                </label>
              </li>
            ))}
            <li className="flex min-h-14 items-center justify-between gap-4 py-2 text-sm">
              <span>
                Debts due now
                <span className="block text-xs text-muted-foreground">Credit cards + one instalment per loan</span>
              </span>
              <Money value={-z.debts} className={cn("shrink-0", z.debts && "text-negative")} />
            </li>
            <li className="flex min-h-14 items-center justify-between gap-4 py-2 text-sm font-semibold">
              <span>Zakatable wealth</span>
              <Money value={z.wealth} />
            </li>
          </ul>
          <p className="mt-3 flex gap-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Due once wealth has stayed above nisab for one lunar year (haul). Gold jewellery worn regularly is often exempt, and scholars differ on
            stocks and crypto: switch off what doesn&apos;t apply to you. Ask your amil or BAZNAS when unsure.
          </p>
        </CardContent>
      </Card>

      <ResponsiveDialog open={paying} onOpenChange={setPaying} title="Record zakat">
        {paying && (
          <TransactionForm
            prefill={{ type: "expense", category: "Donasi", amount: Math.round(z.due), notes: "Zakat maal" }}
            onDone={() => setPaying(false)}
          />
        )}
      </ResponsiveDialog>
    </div>
  )
}

/** One-line dashboard summary linking to the full calculator. */
export function ZakatSummary() {
  const z = useZakat()
  return (
    <Link href="/zakat" className="glass flex min-h-16 items-center gap-3 rounded-2xl px-4 py-3 transition-colors hover:bg-muted/60 md:px-5">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-positive/12 text-positive">
        <HandHeart className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">Zakat maal</span>
        <span className="block truncate text-xs text-muted-foreground">
          {!z.nisab ? (
            "Waiting for the gold price"
          ) : z.liable ? (
            <>
              Above nisab · <Money value={z.due} compact /> due after haul
            </>
          ) : (
            <>
              {formatPercent(z.wealth / z.nisab, 0)} of nisab (<Money value={z.nisab} compact />)
            </>
          )}
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  )
}
