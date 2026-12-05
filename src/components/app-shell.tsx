"use client";

import { MadeBy } from "@/components/made-by";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  LayoutDashboard,
  Layers,
  Plus,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { PriceBoard } from "@/components/price-board";
import { PullToRefresh } from "@/components/pull-to-refresh";
import { PrivacyToggle } from "@/components/privacy-toggle";
import { SyncStatus } from "@/components/sync/sync-status";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { ThemeToggle } from "@/components/theme-toggle";
import { TransactionForm } from "@/components/transactions/transaction-form";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useSyncTriggers } from "@/hooks/use-sync-triggers";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchPrices } from "@/store/slices/pricesSlice";

const NAV = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/assets", label: "Assets", icon: Layers },
  { href: "/transactions", label: "Cash flow", icon: ArrowLeftRight },
  { href: "/settings", label: "Settings", icon: Settings },
];

function usePriceAutoRefresh(enabled: boolean) {
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (!enabled) return;
    // The thunk's condition skips the request unless 24 hours have passed since the last fetch.
    const run = () => void dispatch(fetchPrices());
    run();
    const onVisible = () => document.visibilityState === "visible" && run();
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(run, 60 * 60 * 1000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, [enabled, dispatch]);
}

function Wordmark() {
  return (
    <Link
      href="/"
      className="flex items-center gap-2.5 rounded-lg"
      aria-label="Networth home"
    >
      <span className="flex size-9 items-center justify-center rounded-xl bg-linear-to-br from-[#1e40af] to-[#059669] text-white shadow-lg shadow-primary/30">
        <svg viewBox="0 0 512 512" className="size-5" aria-hidden>
          <g
            fill="none"
            stroke="currentColor"
            strokeWidth="44"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="120,340 210,250 270,300 392,178" />
            <polyline points="320,178 392,178 392,250" />
          </g>
        </svg>
      </span>
      <span className="font-display text-xl">Networth</span>
    </Link>
  );
}

/** Soft colored light sources behind the glass surfaces. Decorative only. */
function Ambient() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div className="absolute -top-40 -left-32 size-136 rounded-full bg-(--orb-1) blur-3xl" />
      <div className="absolute top-1/3 -right-40 size-120 rounded-full bg-(--orb-2) blur-3xl" />
      <div className="absolute -bottom-48 left-1/4 size-112 rounded-full bg-(--orb-3) blur-3xl" />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hydrated = useAppSelector((s) => s.app.hydrated);
  const [quickAdd, setQuickAdd] = useState(false);
  usePriceAutoRefresh(hydrated);
  useSyncTriggers();
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <div className="relative isolate flex min-h-dvh">
      <Ambient />
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-4 py-6 backdrop-blur-xl md:flex">
        <div className="px-2">
          <Wordmark />
        </div>
        <Button
          className="mt-8 h-11 w-full justify-start gap-2 rounded-xl"
          onClick={() => setQuickAdd(true)}
          disabled={!hydrated}
        >
          <Plus /> New transaction
        </Button>
        <nav className="mt-6 flex flex-col gap-1" aria-label="Main">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={cn(
                "group flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted-foreground transition-colors duration-200 hover:bg-sidebar-accent hover:text-foreground",
                isActive(href) &&
                  "bg-sidebar-accent text-sidebar-accent-foreground",
              )}
            >
              <Icon className="size-4.5" aria-hidden />
              {label}
              {isActive(href) && (
                <span
                  className="ml-auto size-1.5 rounded-full bg-current"
                  aria-hidden
                />
              )}
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex gap-3 rounded-xl border border-sidebar-border bg-sidebar-accent/50 p-3 text-xs leading-relaxed text-muted-foreground">
          <ShieldCheck
            className="mt-0.5 size-4 shrink-0 text-positive"
            aria-hidden
          />
          <p>Your data stays on this device. Back it up from Settings.</p>
        </div>
        <MadeBy className="mt-3 px-2" />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border/60 bg-background/60 pt-safe backdrop-blur-xl">
          <div className="flex h-14 items-center justify-between gap-2 px-4 md:h-16 md:px-8">
            <div className="md:hidden">
              <Wordmark />
            </div>
            <div className="hidden min-w-0 flex-1 md:block">
              {hydrated && <PriceBoard variant="inline" />}
            </div>
            <div className="flex items-center gap-1">
              <SyncStatus />
              <PrivacyToggle />
              <ThemeToggle />
            </div>
          </div>
        </header>

        {hydrated && <PullToRefresh />}
        <main
          id="main"
          className="mx-auto w-full max-w-6xl flex-1 px-4 pt-3 pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:px-8 md:pt-8 md:pb-12"
        >
          {hydrated && (
            <PriceBoard variant="strip" className="mb-4 md:hidden" />
          )}
          {children}
        </main>
      </div>

      <nav
        aria-label="Main"
        className="fixed inset-x-3 bottom-3 z-40 rounded-3xl border border-(--glass-edge) bg-card/80 pb-safe shadow-2xl shadow-slate-950/20 backdrop-blur-xl md:hidden"
      >
        <div className="grid grid-cols-5 items-center px-1">
          {NAV.slice(0, 2).map((item) => (
            <NavItem key={item.href} {...item} active={isActive(item.href)} />
          ))}
          <div className="flex justify-center">
            <button
              onClick={() => setQuickAdd(true)}
              disabled={!hydrated}
              aria-label="New transaction"
              className="-mt-7 flex size-14 items-center justify-center rounded-2xl bg-linear-to-br from-[#2563eb] to-[#059669] text-white shadow-xl shadow-primary/40 ring-4 ring-background transition-transform duration-150 active:scale-95 disabled:opacity-60"
            >
              <Plus className="size-6" aria-hidden />
            </button>
          </div>
          {NAV.slice(2).map((item) => (
            <NavItem key={item.href} {...item} active={isActive(item.href)} />
          ))}
        </div>
      </nav>

      <ResponsiveDialog
        open={quickAdd}
        onOpenChange={setQuickAdd}
        title="New transaction"
      >
        {quickAdd && <TransactionForm onDone={() => setQuickAdd(false)} />}
      </ResponsiveDialog>
    </div>
  );
}

function NavItem({
  href,
  label,
  icon: Icon,
  active,
}: (typeof NAV)[number] & { active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-medium text-muted-foreground transition-colors duration-200 active:bg-muted",
        active && "text-primary dark:text-foreground",
      )}
    >
      <span
        className={cn(
          "flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-200",
          active && "bg-primary/12 dark:bg-white/10",
        )}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      {label}
    </Link>
  );
}
