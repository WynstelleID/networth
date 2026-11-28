"use client"

import { Eye, EyeOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAppDispatch, useAppSelector } from "@/store/hooks"
import { toggleHideBalances } from "@/store/slices/settingsSlice"

export function PrivacyToggle() {
  const hidden = useAppSelector((s) => s.settings.hideBalances)
  const dispatch = useAppDispatch()
  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-11 rounded-full md:size-10"
      aria-pressed={hidden}
      aria-label={hidden ? "Show balances" : "Hide balances"}
      onClick={() => dispatch(toggleHideBalances())}
    >
      {hidden ? <EyeOff /> : <Eye />}
    </Button>
  )
}
