import type { EncryptedPayload, SyncData } from "./types"

const KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")

function fromB64url(s: string) {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4)
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}

const b64 = (bytes: Uint8Array) => {
  let s = ""
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

/** 256-bit random secret. It never leaves the device except inside a link the user shares. */
export function generateSyncKey() {
  return b64url(crypto.getRandomValues(new Uint8Array(32)))
}

/** Accepts a raw code or a full link ("https://…/link#CODE") and returns the code, or null. */
export function parseSyncCode(input: string) {
  const code = input.trim().split("#").pop()?.trim() ?? ""
  return KEY_PATTERN.test(code) ? code : null
}

async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("")
}

/** The server only sees ids derived from the key, never the key itself. */
export async function deriveVault(key: string) {
  const [id, token] = await Promise.all([sha256Hex(`networth-vault:${key}`), sha256Hex(`networth-auth:${key}`)])
  return { vault: id.slice(0, 32), token }
}

const aesKey = (key: string) => crypto.subtle.importKey("raw", fromB64url(key), "AES-GCM", false, ["encrypt", "decrypt"])

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  return new Uint8Array(await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream)).arrayBuffer())
}

export async function encryptSyncData(data: SyncData, key: string): Promise<EncryptedPayload> {
  const z = typeof CompressionStream !== "undefined"
  let bytes: Uint8Array = new TextEncoder().encode(JSON.stringify(data))
  if (z) bytes = await pipe(bytes, new CompressionStream("gzip"))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(key), bytes as BufferSource))
  return { v: 1, iv: b64(iv), ct: b64(ct), z }
}

export async function decryptSyncData(payload: EncryptedPayload, key: string): Promise<SyncData> {
  let bytes: Uint8Array
  try {
    bytes = new Uint8Array(
      await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(payload.iv) as BufferSource }, await aesKey(key), fromB64(payload.ct) as BufferSource),
    )
  } catch {
    throw new Error("Can't decrypt the synced data. The sync code doesn't match.")
  }
  if (payload.z) bytes = await pipe(bytes, new DecompressionStream("gzip"))
  return JSON.parse(new TextDecoder().decode(bytes)) as SyncData
}
