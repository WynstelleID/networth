"use client"

import { useMemo } from "react"
import { encode } from "uqr"

/** QR as a single SVG path. Always dark-on-white so phone cameras read it in either theme. */
export function QrCode({ value, label, className }: { value: string; label: string; className?: string }) {
  const { size, d } = useMemo(() => {
    const qr = encode(value, { ecc: "M", border: 2 })
    let path = ""
    qr.data.forEach((row, y) => row.forEach((on, x) => on && (path += `M${x} ${y}h1v1h-1z`)))
    return { size: qr.size, d: path }
  }, [value])

  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} className={className} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#ffffff" />
      <path d={d} fill="#0f172a" />
    </svg>
  )
}
