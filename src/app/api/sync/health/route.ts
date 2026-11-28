import { connection } from "next/server"
import { probeBlobs, syncBackend, syncStore } from "@/lib/server/sync-store"

/** Diagnostics only: reads a key that never exists and reports which storage paths respond. Writes nothing. */
export async function GET() {
  await connection()
  syncStore()
  const backend = syncBackend()
  const blobs = backend === "netlify" ? await probeBlobs() : null
  return Response.json(
    {
      backend,
      context: { env: !!process.env.NETLIFY_BLOBS_CONTEXT, global: "netlifyBlobsContext" in globalThis },
      blobs,
    },
    { headers: { "cache-control": "no-store" } },
  )
}
