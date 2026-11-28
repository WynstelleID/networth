# Networth

Personal net worth, investments, and cash flow tracker (IDR). Next.js PWA, data stored on your device, optional encrypted sync between devices.

## Develop

```bash
npm install
npm run dev          # http://localhost:3000
```

Verify before shipping: `npx tsc --noEmit && npx eslint src && npm run build`.

Sync storage is picked at runtime, first match wins:

1. **Upstash Redis**, when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set (recommended).
2. **Netlify Blobs**, when running on Netlify without Upstash.
3. **Local file** in `.data/sync/` (git-ignored) everywhere else, e.g. `npm run dev`.

`/api/sync/health` reports which one is active and whether it responds. It only reads, never writes.

## Deploy to Netlify

1. Push this folder to a GitHub, GitLab, or Bitbucket repo.
2. In Netlify: **Add new project → Import an existing project**, pick the repo.
3. Keep the detected settings (from `netlify.toml`: build `npm run build`, publish `.next`, Node 22).
4. Set up sync storage (free):
   1. Sign up at [upstash.com](https://upstash.com) → **Create database** (Redis). Pick the region closest to your Netlify functions: `us-east-2` (Ohio, Netlify's default) or else `us-east-1` (N. Virginia).
   2. On the database page, open the **REST API** section and copy `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
   3. In Netlify: **Project configuration → Environment variables → Add a variable**, add both with those exact names.
5. Deploy (environment variable changes only apply to new deploys). Open `/api/sync/health`: it should say `"backend":"upstash"` and `"ok":true`.
5. Optional: **Domain management** to use your own domain instead of `*.netlify.app`.

Credit tips (free plan, 300 credits/month shared across all your projects):

- Each production deploy costs 15 credits. Deploy previews from branches are free, so batch changes before merging to the production branch.
- Day-to-day use of this app is roughly 10–20 credits/month.
- Check **Team → Usage & billing** now and then.

## Sync phone and laptop

1. On the first device: **Settings → Sync devices → Turn on sync**. A QR code and link appear.
2. On the second device: scan the QR with the phone camera, or open the link (send it to yourself). Tap **Link device**.
3. Data from both devices is merged. After that, changes sync a few seconds after you make them, when the app comes back into view, and every 2 minutes while it is open.

How it works:

- Everything is encrypted in the browser (AES-256-GCM) before upload. The server stores ciphertext only and never sees the key.
- The sync link contains the key after `#`, which browsers never send to a server. Treat the link like a password; anyone with it can read your data.
- Merge rule: per asset or transaction, the newest edit wins; deletes sync too. If both devices edit the same item before syncing, the later edit wins.
- Lose the link on every device and the synced copy can't be decrypted. Keep an occasional **Export JSON** backup (it never includes the sync key).
