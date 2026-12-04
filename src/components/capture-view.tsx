"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import { ClipboardPaste } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { TransactionForm } from "@/components/transactions/transaction-form"
import { PageHeader } from "@/components/page-header"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { assetTitle } from "@/lib/assets"
import { parseReceipt } from "@/lib/receipt"
import type { LiquidAsset, Transaction } from "@/lib/types"
import { selectLiquidAccounts, useAppSelector } from "@/store/hooks"

/** Text arrives after `#text=` so it never reaches the server or its logs. Read once, then removed from the URL. */
function readText() {
  const text = new URLSearchParams(window.location.hash.slice(1)).get("text") ?? ""
  if (text) history.replaceState(null, "", window.location.pathname)
  return text
}

const nameOf = (a: LiquidAsset) => `${assetTitle(a)} ${"institution" in a ? a.institution : ""} ${"platform" in a ? a.platform : ""}`.toLowerCase()

export function CaptureView() {
  const router = useRouter()
  const accounts = useAppSelector(selectLiquidAccounts).filter((a) => !("currency" in a) || !a.currency || a.currency === "IDR")
  const [text, setText] = useState(readText)
  const guess = text ? parseReceipt(text) : null

  async function paste() {
    try {
      const t = (await navigator.clipboard.readText()).trim()
      if (!t) return void toast.error("The clipboard is empty. Run the Shortcut first.")
      setText(t)
    } catch {
      toast.error("Couldn't read the clipboard. Allow pasting when iPhone asks.")
    }
  }

  if (!guess) return <SetupGuide onPaste={paste} />

  const byHint = accounts.find((a) => guess.hints.some((h) => nameOf(a).includes(h)))
  const cp = guess.counterparty?.toLowerCase() ?? ""
  const byCounterparty = cp ? accounts.find((a) => a !== byHint && nameOf(a).split(/[\s·]+/).some((w) => w.length > 2 && cp.includes(w))) : undefined
  const prefill: Partial<Transaction> = {
    type: guess.type,
    amount: guess.amount,
    date: guess.date,
    notes: guess.counterparty,
    ...(guess.type === "transfer"
      ? { accountId: byHint?.id, accountField: "balance", toAccountId: byCounterparty?.id, toAccountField: "balance", fee: guess.fee || undefined }
      : { accountId: byHint?.id, accountField: "balance" }),
  }

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Dari screenshot" title="Record receipt">
        Check what was read, fill in anything missing, then record it.
      </PageHeader>
      <Card>
        <CardContent>
          <TransactionForm prefill={prefill} onDone={() => router.push("/transactions")} />
        </CardContent>
      </Card>
      <details className="rounded-2xl border p-4 text-sm">
        <summary className="cursor-pointer font-medium">Text read from the screenshot</summary>
        <pre className="mt-3 text-xs whitespace-pre-wrap text-muted-foreground">{text}</pre>
      </details>
    </div>
  )
}

function SetupGuide({ onPaste }: { onPaste: () => void }) {
  const steps = [
    "Open the Shortcuts app, tap +, and name it “Record to Networth”.",
    "Tap the (i) button, turn on “Show in Share Sheet”, and set it to receive Images and Screenshots.",
    "Add the action “Extract Text from Image” (input: Shortcut Input).",
    "Add “URL Encode” for the Extracted Text.",
    `Add “Text”: ${typeof window !== "undefined" ? window.location.origin : ""}/capture#text= followed by the URL Encoded Text variable.`,
    "Add “Open URLs” with that Text.",
  ]
  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Dari screenshot" title="Record from a screenshot" />
      <Card>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">Ran the “Copy for Networth” Shortcut? Paste its text here to fill the form.</p>
          <Button className="h-11 w-full rounded-xl sm:w-auto" onClick={onPaste}>
            <ClipboardPaste aria-hidden /> Paste receipt
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Set up the iPhone Shortcut (once)</CardTitle>
          <CardDescription>iPhone reads the text on your phone. Only the text is sent here, after the # in the link, so it never reaches the server.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <ol className="list-decimal space-y-2 pl-5">{steps.map((s) => <li key={s}>{s}</li>)}</ol>
          <p className="text-muted-foreground">
            Use it: on a screenshot tap Share → Record to Networth. For one tap without saving the screenshot, make a copy that starts with “Take
            Screenshot” and assign it in Settings → Accessibility → Touch → Back Tap.
          </p>
          <p className="text-muted-foreground">
            Shortcuts opens Safari. If you also use Networth from the Home Screen, turn on sync in both so the entry reaches the app.
          </p>
          <p className="font-medium">Using the Home Screen app instead</p>
          <p className="text-muted-foreground">
            Make a second Shortcut, “Copy for Networth”: Receive Images from Share Sheet → Extract Text from Shortcut Input → Copy to Clipboard
            (Extracted Text). Run it on a screenshot, open Networth, go to Cash flow → From receipt, and tap Paste receipt.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
