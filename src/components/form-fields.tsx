"use client"

import { useId } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

export function Field({
  label,
  hint,
  children,
  className,
  htmlFor,
}: {
  label: string
  hint?: React.ReactNode
  children: React.ReactNode
  className?: string
  htmlFor?: string
}) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={htmlFor} className="text-xs text-muted-foreground">
        {label}
      </Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

const groupFmt = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 })

/** Whole-rupiah input that shows thousands separators while typing. */
export function AmountInput({
  label,
  value,
  onChange,
  hint,
  prefix = "Rp",
  required,
  autoFocus,
}: {
  label: string
  value: number | undefined
  onChange: (v: number | undefined) => void
  hint?: React.ReactNode
  prefix?: string
  required?: boolean
  autoFocus?: boolean
}) {
  const id = useId()
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-sm text-muted-foreground">
          {prefix}
        </span>
        <Input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          required={required}
          autoFocus={autoFocus}
          className="h-11 pl-9 text-base tabular-nums md:text-sm"
          value={value === undefined ? "" : groupFmt.format(value)}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "")
            onChange(digits ? Number(digits) : undefined)
          }}
        />
      </div>
    </Field>
  )
}

/** Decimal input for grams, shares, coin amounts, and USD prices. Keeps the raw string so "0." stays typeable. */
export function DecimalInput({
  label,
  value,
  onChange,
  hint,
  suffix,
  required,
  placeholder,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  hint?: React.ReactNode
  suffix?: string
  required?: boolean
  placeholder?: string
}) {
  const id = useId()
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <div className="relative">
        <Input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          required={required}
          placeholder={placeholder}
          className={cn("h-11 text-base tabular-nums md:text-sm", suffix && "pr-12")}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(",", ".").replace(/[^0-9.]/g, ""))}
        />
        {suffix && (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
            {suffix}
          </span>
        )}
      </div>
    </Field>
  )
}

export function TextInput({
  label,
  value,
  onChange,
  placeholder,
  required,
  hint,
  className,
  list,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  required?: boolean
  hint?: React.ReactNode
  className?: string
  list?: string
}) {
  const id = useId()
  return (
    <Field label={label} hint={hint} htmlFor={id} className={className}>
      <Input
        id={id}
        className="h-11 text-base md:text-sm"
        value={value}
        placeholder={placeholder}
        required={required}
        list={list}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  )
}

export const toNum = (s: string) => {
  const n = parseFloat(s)
  return Number.isFinite(n) ? n : 0
}
