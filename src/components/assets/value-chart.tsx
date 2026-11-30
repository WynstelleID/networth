"use client"

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { formatDate, formatIDRCompact } from "@/lib/format"

export interface Point {
  date: string
  value: number
}

/** Area chart of a value over days. Shows an honest message instead of a line until there are two points. */
export function ValueChart({ points, empty, format = formatIDRCompact }: { points: Point[]; empty: string; format?: (v: number) => string }) {
  if (points.length < 2)
    return <div className="flex h-52 items-center justify-center rounded-2xl border border-dashed px-6 text-center text-sm text-muted-foreground">{empty}</div>
  return (
    <ChartContainer config={{ value: { label: "Value", color: "var(--chart-1)" } }} className="aspect-auto h-52 w-full" initialDimension={{ width: 600, height: 208 }}>
      <AreaChart data={points} margin={{ left: -4, right: 4, top: 8, bottom: 0 }}>
        <defs>
          <linearGradient id="vc-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-value)" stopOpacity={0.25} />
            <stop offset="100%" stopColor="var(--color-value)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={28} tickFormatter={(d) => formatDate(d, { day: "numeric", month: "short" })} />
        <YAxis width={56} tickLine={false} axisLine={false} domain={["auto", "auto"]} tickFormatter={(v) => format(v)} />
        <ChartTooltip content={<ChartTooltipContent labelFormatter={(d) => formatDate(String(d), { day: "numeric", month: "short", year: "numeric" })} formatter={(v) => format(Number(v))} />} />
        <Area dataKey="value" type="monotone" stroke="var(--color-value)" strokeWidth={2} fill="url(#vc-fill)" isAnimationActive={false} />
      </AreaChart>
    </ChartContainer>
  )
}
