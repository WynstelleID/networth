import { connection } from "next/server"
import { probeStorage } from "@/lib/server/sync-store"

/** Diagnostics only: reads keys that never exist and reports which storage paths respond. Writes nothing. */
export async function GET() {
  await connection()
  return Response.json(await probeStorage(), { headers: { "cache-control": "no-store" } })
}
