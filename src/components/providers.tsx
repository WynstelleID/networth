"use client"

import { useEffect, useState } from "react"
import { Provider } from "react-redux"
import { ThemeProvider } from "next-themes"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { makeStore } from "@/store"
import { hydrate } from "@/store/actions"
import { loadState } from "@/store/persist"

export function Providers({ children }: { children: React.ReactNode }) {
  const [store] = useState(makeStore)
  // Selectors read this during hydration, so segments that hydrate late (streamed) still match the server HTML.
  const [serverState] = useState(() => store.getState())

  // Hydrate after mount so the server render and first client render share the same default state.
  useEffect(() => {
    const stop = store.startListeners()
    if (!store.getState().app.hydrated) store.dispatch(hydrate(loadState()))
    return stop
  }, [store])

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {})
  }, [])

  return (
    <Provider store={store} serverState={serverState}>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        <TooltipProvider>
          {children}
          <Toaster position="top-center" />
        </TooltipProvider>
      </ThemeProvider>
    </Provider>
  )
}
