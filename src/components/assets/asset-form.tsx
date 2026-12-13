"use client"

import { useState } from "react"
import { toast } from "sonner"
import { AmountInput, DecimalInput, Field, TextInput, toNum } from "@/components/form-fields"
import { Money } from "@/components/money"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { assetFromDraft, type AssetDraft, draftFromAsset, emptyDraft, validateDraft } from "@/lib/assets"
import { CATEGORIES, FUND_TYPES, GOLD_BRANDS, LOAN_KINDS, POPULAR_COINS } from "@/lib/categories"
import { formatIDR, uid } from "@/lib/format"
import type { Asset, AssetCategory, GoldBrand, LoanKind, MutualFundType } from "@/lib/types"
import { fxRate, valueAsset } from "@/lib/valuation"
import { type Currency, FX_CURRENCIES, isForeign } from "@/lib/currency"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { addAsset, removeAsset, updateAsset } from "@/store/slices/assetsSlice"
import { addTrackedCoin, fetchPrices } from "@/store/slices/pricesSlice"

const BANKS = ["BCA", "Mandiri", "BRI", "BNI", "CIMB Niaga", "Permata", "BSI", "Danamon", "OCBC", "BTN"]
const DIGITAL_BANKS = ["Bank Jago", "SeaBank", "blu by BCA", "Jenius", "Superbank", "Neobank", "Allo Bank", "Krom", "Line Bank"]
const ECOMMERCE = ["Shopee", "Tokopedia", "TikTok Shop", "Lazada", "Blibli", "Bukalapak"]
const LENDERS = ["BCA", "Mandiri", "BRI", "BNI", "BTN", "Kredivo", "Akulaku", "SPayLater", "GoPayLater", "Adira", "FIF", "BFI"]
const EXCHANGES = ["Indodax", "Pintu", "Tokocrypto", "Reku", "Binance", "Bybit", "OKX", "Ledger", "MetaMask"]

function Datalist({ id, items }: { id: string; items: string[] }) {
  return (
    <datalist id={id}>
      {items.map((i) => (
        <option key={i} value={i} />
      ))}
    </datalist>
  )
}

export function AssetForm({
  asset,
  defaultCategory = "bank",
  onDone,
}: {
  asset?: Asset
  defaultCategory?: AssetCategory
  onDone: () => void
}) {
  const dispatch = useAppDispatch()
  const prices = useAppSelector((s) => s.prices)
  const settings = useAppSelector((s) => s.settings)
  const [d, setD] = useState<AssetDraft>(() => (asset ? draftFromAsset(asset) : emptyDraft(defaultCategory)))
  const [confirmDelete, setConfirmDelete] = useState(false)
  const set = <K extends keyof AssetDraft>(k: K, v: AssetDraft[K]) => setD((p) => ({ ...p, [k]: v }))

  const preview = valueAsset(assetFromDraft(d, "preview", 0), prices, settings)
  const customCoin = !POPULAR_COINS.some((c) => c.id === d.coinId)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const err = validateDraft(d)
    if (err) return void toast.error(err)
    const next = assetFromDraft(d, asset?.id ?? uid(), asset?.createdAt ?? Date.now())
    if (asset) dispatch(updateAsset(next))
    else dispatch(addAsset(next))
    if (next.category === "crypto" && !prices.crypto[next.coinId]) {
      dispatch(addTrackedCoin(next.coinId))
      void dispatch(fetchPrices({ force: true }))
    }
    toast.success(asset ? "Asset saved" : "Asset added")
    onDone()
  }

  function remove() {
    if (!asset) return
    if (!confirmDelete) return setConfirmDelete(true)
    dispatch(removeAsset(asset.id))
    toast.success("Asset deleted")
    onDone()
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      {!asset && (
        <Field label="Category">
          <Select value={d.category} onValueChange={(v) => setD({ ...emptyDraft(v as AssetCategory), name: d.name })}>
            <SelectTrigger className="h-11 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              {CATEGORIES.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  <c.icon /> {c.label}
                  <span className="text-muted-foreground">· {c.description}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      )}

      {d.category === "gold" && (
        <>
          <TextInput label="Label" value={d.name} onChange={(v) => set("name", v)} placeholder="e.g. Batangan 10 g" />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Brand">
              <Select value={d.brand} onValueChange={(v) => set("brand", v as GoldBrand)}>
                <SelectTrigger className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {GOLD_BRANDS.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <DecimalInput label="Weight" value={d.grams} onChange={(v) => set("grams", v)} suffix="g" required />
          </div>
          <AmountInput label="Buy price per gram (optional)" value={d.buyPricePerGram} onChange={(v) => set("buyPricePerGram", v)} />
          <AmountInput
            label="Override price per gram (optional)"
            value={d.manualPricePerGram}
            onChange={(v) => set("manualPricePerGram", v)}
            hint="Leave empty to use the fetched market price."
          />
        </>
      )}

      {d.category === "idx" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <TextInput label="Ticker" value={d.ticker} onChange={(v) => set("ticker", v.toUpperCase())} placeholder="BBCA" required />
            <DecimalInput label="Lots" value={d.lots} onChange={(v) => set("lots", v)} hint="1 lot = 100 shares" required />
          </div>
          <TextInput label="Company (optional)" value={d.name} onChange={(v) => set("name", v)} placeholder="Bank Central Asia" />
          <div className="grid grid-cols-2 gap-3">
            <AmountInput label="Avg buy price / share" value={d.avgPrice} onChange={(v) => set("avgPrice", v)} />
            <AmountInput label="Current price / share" value={d.currentPrice} onChange={(v) => set("currentPrice", v)} />
          </div>
        </>
      )}

      {d.category === "us" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <TextInput label="Ticker" value={d.ticker} onChange={(v) => set("ticker", v.toUpperCase())} placeholder="VOO" required />
            <DecimalInput label="Shares" value={d.shares} onChange={(v) => set("shares", v)} required />
          </div>
          <TextInput label="Name (optional)" value={d.name} onChange={(v) => set("name", v)} placeholder="Vanguard S&P 500 ETF" />
          <div className="grid grid-cols-2 gap-3">
            <DecimalInput label="Avg buy price" value={d.avgPriceUsd} onChange={(v) => set("avgPriceUsd", v)} suffix="USD" />
            <DecimalInput label="Current price" value={d.currentPriceUsd} onChange={(v) => set("currentPriceUsd", v)} suffix="USD" />
          </div>
        </>
      )}

      {(d.category === "bank" || d.category === "digital") && (
        <div className="grid grid-cols-2 gap-3">
          <TextInput
            label="Bank"
            value={d.institution}
            onChange={(v) => set("institution", v)}
            list={`${d.category}-list`}
            placeholder={d.category === "bank" ? "BCA" : "Bank Jago"}
            required
          />
          <Datalist id={`${d.category}-list`} items={d.category === "bank" ? BANKS : DIGITAL_BANKS} />
          <TextInput label="Account label (optional)" value={d.name} onChange={(v) => set("name", v)} placeholder="Main" />
        </div>
      )}

      {d.category === "bank" && <BalanceInput d={d} set={set} label="Balance" />}

      {d.category === "digital" && (
        <>
          <div className="grid gap-3 rounded-lg border p-3">
            <p className="text-xs font-medium">Savings / ATM balance or pocket · counted as asset</p>
            <BalanceInput d={d} set={set} label="Balance" />
          </div>
          <div className="grid gap-3 rounded-lg border border-dashed p-3">
            <p className="text-xs font-medium">Credit card · counted as liability</p>
            <div className="grid grid-cols-2 gap-3">
              <AmountInput label="Used" value={d.creditUsed} onChange={(v) => set("creditUsed", v)} />
              <AmountInput label="Limit (optional)" value={d.creditLimit} onChange={(v) => set("creditLimit", v)} />
            </div>
          </div>
        </>
      )}

      {d.category === "mutual" && (
        <>
          <TextInput label="Fund name" value={d.name} onChange={(v) => set("name", v)} placeholder="Sucorinvest Money Market Fund" required />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Type">
              <Select value={d.fundType} onValueChange={(v) => set("fundType", v as MutualFundType)}>
                <SelectTrigger className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {FUND_TYPES.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <TextInput label="Platform (optional)" value={d.manager} onChange={(v) => set("manager", v)} placeholder="Bibit" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <AmountInput label="Invested (optional)" value={d.investedAmount} onChange={(v) => set("investedAmount", v)} />
            <AmountInput label="Current value" value={d.currentValue} onChange={(v) => set("currentValue", v)} />
          </div>
        </>
      )}

      {d.category === "ecommerce" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <TextInput label="Platform" value={d.platform} onChange={(v) => set("platform", v)} list="ecom-list" placeholder="Shopee" required />
            <Datalist id="ecom-list" items={ECOMMERCE} />
            <TextInput label="Balance type" value={d.name} onChange={(v) => set("name", v)} placeholder="Seller funds / Refund" />
          </div>
          <AmountInput label="Held balance" value={d.balance} onChange={(v) => set("balance", v)} />
        </>
      )}

      {d.category === "crypto" && (
        <>
          <Field label="Coin">
            <Select
              value={customCoin ? "__custom" : d.coinId}
              onValueChange={(v) => {
                if (v === "__custom") return setD((p) => ({ ...p, coinId: "", symbol: "" }))
                const c = POPULAR_COINS.find((x) => x.id === v)!
                setD((p) => ({ ...p, coinId: c.id, symbol: c.symbol }))
              }}
            >
              <SelectTrigger className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                {POPULAR_COINS.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    <span className="font-mono text-xs">{c.symbol}</span> {c.name}
                  </SelectItem>
                ))}
                <SelectItem value="__custom">Other coin…</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          {customCoin && (
            <div className="grid grid-cols-2 gap-3">
              <TextInput
                label="CoinGecko ID"
                value={d.coinId}
                onChange={(v) => set("coinId", v.toLowerCase().trim())}
                placeholder="pepe"
                hint="From the coin's CoinGecko URL."
                required
              />
              <TextInput label="Symbol" value={d.symbol} onChange={(v) => set("symbol", v.toUpperCase())} placeholder="PEPE" />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <DecimalInput label="Amount" value={d.amount} onChange={(v) => set("amount", v)} suffix={d.symbol || undefined} required />
            <TextInput label="Exchange / wallet" value={d.platform} onChange={(v) => set("platform", v)} list="ex-list" placeholder="Indodax" />
            <Datalist id="ex-list" items={EXCHANGES} />
          </div>
          <AmountInput
            label="Override price (optional)"
            value={d.manualPriceIdr}
            onChange={(v) => set("manualPriceIdr", v)}
            hint={
              prices.crypto[d.coinId]
                ? `Market: ${formatIDR(prices.crypto[d.coinId].idr)} per ${d.symbol || "coin"}`
                : "No market price yet. Saving fetches it from CoinGecko."
            }
          />
        </>
      )}

      {(d.category === "cash" || d.category === "petty") && (
        <>
          <TextInput
            label="Label (optional)"
            value={d.name}
            onChange={(v) => set("name", v)}
            placeholder={d.category === "petty" ? "Dompet" : isForeign(d.currency) ? "Dollar notes" : "At home"}
          />
          {d.category === "cash" ? (
            <BalanceInput d={d} set={set} label="Amount" />
          ) : (
            <AmountInput label="Amount" value={d.balance} onChange={(v) => set("balance", v)} />
          )}
        </>
      )}

      {d.category === "loan" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <TextInput label="Lender" value={d.institution} onChange={(v) => set("institution", v)} list="lender-list" placeholder="BTN" required />
            <Datalist id="lender-list" items={LENDERS} />
            <Field label="Type">
              <Select value={d.kind} onValueChange={(v) => set("kind", v as LoanKind)}>
                <SelectTrigger className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {LOAN_KINDS.map((k) => (
                    <SelectItem key={k.id} value={k.id}>
                      {k.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <TextInput label="Label (optional)" value={d.name} onChange={(v) => set("name", v)} placeholder="Rumah Bekasi" />
          <AmountInput
            label="Still owed"
            value={d.outstanding}
            onChange={(v) => set("outstanding", v)}
            hint="Remaining principal. Record payments as a transfer to this loan; put the interest in the fee."
          />
          <div className="grid grid-cols-2 gap-3">
            <AmountInput label="Borrowed (optional)" value={d.principal} onChange={(v) => set("principal", v)} />
            <AmountInput label="Monthly payment (optional)" value={d.monthlyPayment} onChange={(v) => set("monthlyPayment", v)} />
          </div>
        </>
      )}

      <Field label="Notes (optional)">
        <Textarea value={d.notes} onChange={(e) => set("notes", e.target.value)} rows={2} className="text-base md:text-sm" />
      </Field>

      <Separator />
      <div className="flex items-baseline justify-between">
        <span className="text-xs text-muted-foreground">{d.category === "loan" ? "Debt" : "Value now"}</span>
        <div className="text-right">
          <Money value={d.category === "loan" ? -preview.liability : preview.value} className="font-display text-2xl" />
          {d.category !== "loan" && preview.liability > 0 && (
            <p className="text-xs text-negative">
              Credit card <Money value={-preview.liability} />
            </p>
          )}
          {preview.priceMissing && toNum(d.grams || d.amount || d.shares || "0") > 0 && (
            <p className="text-xs text-muted-foreground">Price missing. Refresh prices or enter one.</p>
          )}
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        {asset ? (
          <Button type="button" variant="destructive" onClick={remove} className="h-11">
            {confirmDelete ? "Tap again to delete" : "Delete"}
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" className="h-11 sm:min-w-32">
          {asset ? "Save changes" : "Add asset"}
        </Button>
      </div>
    </form>
  )
}

/**
 * Currency picker + amount. Rupiah uses the whole-number input; foreign currencies (valas) take decimals and are
 * valued at the live rate. Foreign balances aren't offered as transaction accounts, since transactions are in IDR.
 */
function BalanceInput({
  d,
  set,
  label,
}: {
  d: AssetDraft
  set: <K extends keyof AssetDraft>(k: K, v: AssetDraft[K]) => void
  label: string
}) {
  const prices = useAppSelector((s) => s.prices)
  const rate = fxRate(d.currency, prices)
  return (
    <div className="grid grid-cols-[7.5rem_1fr] items-start gap-3">
      <Field label="Currency">
        <Select value={d.currency} onValueChange={(v) => set("currency", v as Currency)}>
          <SelectTrigger className="h-11 w-full" aria-label="Currency">
            <SelectValue>{d.currency}</SelectValue>
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectItem value="IDR">IDR · Rupiah</SelectItem>
            {FX_CURRENCIES.map((c) => (
              <SelectItem key={c.code} value={c.code}>
                {c.code} · {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      {isForeign(d.currency) ? (
        <DecimalInput
          label={label}
          value={d.fxAmount}
          onChange={(v) => set("fxAmount", v)}
          suffix={d.currency}
          hint={
            rate
              ? `${formatIDR(rate)} per ${d.currency}, live rate. Not used for transactions.`
              : `No ${d.currency} rate yet. Refresh prices in Settings.`
          }
        />
      ) : (
        <AmountInput label={label} value={d.balance} onChange={(v) => set("balance", v)} />
      )}
    </div>
  )
}
