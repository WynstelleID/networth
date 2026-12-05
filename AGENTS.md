<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project notes

- Stack: Next.js 16 (App Router, `cacheComponents` on), Tailwind v4, shadcn/ui (radix-nova, `cn` package), Redux Toolkit, next-themes, Recharts.
- Verify: `npx tsc --noEmit && npx eslint src && npm run build`.
- State lives in `src/store` (slices: assets, transactions, prices, settings, history, app). Persisted to `localStorage` key `networth:v1` by a listener middleware.
- Listeners are registered on client mount (`store.startListeners()` in `components/providers.tsx`), never at store creation: RTK `startListening` calls `Math.random`, which fails prerendering under Cache Components.
- The app renders a skeleton until `app.hydrated` is true, so no client-only values (Date, localStorage) reach the server render.
- Price proxies: `app/api/gold` (logam-mulia-api: `anekalogam` for Antam, `galeri24` for UBS/Galeri 24) and `app/api/crypto` (CoinGecko). Client refetches at most once per 24 h (`PRICE_TTL_MS`).
- Service worker `public/sw.js` registers in production only.
- Design system (from UI UX Pro Max skill, "Personal Finance Tracker" profile): Glassmorphism + dark mode, trust blue `#1E40AF` / profit green `#059669`, bg `#0F172A`-family. Fonts: Plus Jakarta Sans (`font-display` for hero numbers and titles, `label-mono` for uppercase eyebrows, card titles via `font-heading`), Inter (body and UI). Tokens live in `src/app/globals.css`; use the `glass`, `animate-rise` (set `--i` for stagger), `font-display`, `label-mono` utilities instead of ad-hoc styles. Mobile touch targets are 44px (`h-11` / `size-11`).
- Sync: `src/lib/sync/` (types, AES-GCM crypto, pure `mergeSyncData`), `src/store/sync.ts` (`runSync` pull → merge → conditional push with etag, retries on 409), `src/store/slices/syncSlice.ts` (key, status, tombstones). Server: `app/api/sync/route.ts` + `src/lib/server/sync-store.ts`. Backend order: Upstash Redis REST (env `UPSTASH_REDIS_REST_URL`/`_TOKEN`, atomic compare-and-set via EVAL) → Netlify Blobs → file in `.data/sync`. `/api/sync/health` is a read-only probe. Netlify Blobs reads stalled in production on networth9.netlify.app (the client retries 5xx silently), which is why Upstash is the recommended backend. Synced: assets, transactions, tombstones, snapshots, prices, `goldValuation`/`autoAdjustBalance`. Device-only: `hideBalances`, sync key. Any new synced field needs an `updatedAt` bump so merges pick the newer copy.
- RTK `listenerApi.condition()` only resolves on a future action; check current state first.
- Deploy target: Netlify (`netlify.toml`). See README.
- Foreign currency (valas): `src/lib/currency.ts`. Bank, Bank Digital (savings only) and Cash take an optional `currency`; balances are stored in that currency and valued via `fxRate()` (IDR per unit from `/api/crypto` → `prices.fx`; USD honours the manual override). Foreign balances are excluded from transaction accounts, since transactions are IDR.
- Transfers: `type: "transfer"` with `accountId/accountField` (from) and `toAccountId/toAccountField` (to; `credit` = credit card payment) plus optional `fee`. `applyEffect` in `transactionsSlice` moves amount+fee out and amount in, and reverses on edit/delete. `monthlySummary` ignores transfers except the fee (counted as expense).
- Sell/buy investments are transfers with a `holding` side (`accountField`/`toAccountField = "holding"`, `qty` in lots/shares/coins/grams; mutual funds use the rupiah amount). `adjustHolding` in `assetsSlice` changes units and, for buys, the weighted average cost (cost = amount + fee). Sells keep the average. Only one side may be an investment. Undoing an old buy after later sales gives an approximate average (no history replay).
- Stock prices: `/api/stocks?symbols=` proxies Yahoo Finance's public chart endpoint (no official API). IDX tickers are fetched as `TICKER.JK` (IDR), US tickers as-is (USD), IHSG as `^JKSE`. Stored in `prices.stocks`; `valueAsset` prefers the live price and falls back to the typed `currentPrice` / `currentPriceUsd`.
- Detail pages: `/assets/[category]` (static params for the 10 categories, `CategoryView`) and `/asset?id=` (`HoldingView`; ids live only in the browser, so query string + Suspense). Snapshots store `byAsset` (IDR per asset id) from Nov 2026. `/api/history` returns daily prices: `kind=stock&symbol=` (Yahoo) or `kind=crypto&id=` (CoinGecko, IDR). Stocks/ETFs/crypto chart current units × past prices; other assets chart recorded `byAsset` values.
- Currency exchange is a transfer with one foreign-currency balance side (e.g. Jago IDR → SGD pocket): `amount` is the rupiah side, `qty` the foreign units; categories "Beli valas" / "Jual valas". One side must be rupiah.
- Receipt capture: `/capture#text=<url-encoded text>` (text after `#`, never sent to the server). `src/lib/receipt.ts` parses amount/fee/date/type/counterparty; `CaptureView` prefills `TransactionForm` via `prefill`. Parser self-check: `node --experimental-strip-types --no-warnings scripts/check-receipt.ts`. iPhone Shortcut steps are shown at `/capture` without a hash.
- Video skill: `.devin/skills/motion-design` (from howseen-ai/claude-motion-design, MIT). Run its scripts with `~/.venvs/motion-design/bin/python` (playwright, imageio-ffmpeg, numpy, pillow installed there). Put films in `video/<name>/` (not `~/Desktop/Howseen AI/…` as the skill text says); render output (`video/*/out`, frames) is git-ignored. App screens for videos: Playwright screenshots of the running app with demo data.
- Pull to refresh (`src/components/pull-to-refresh.tsx`, mounted in `AppShell`): touch-only, from scrollY 0, ignored inside dialogs/drawers/selects. Releasing past 72 px forces a price refresh and runs sync if it's on (no page reload).
