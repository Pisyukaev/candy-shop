import { parseState } from './store'
import type { AppState } from './domain/types'

/** Hash prefix of a shared link: `#s=<data>`. */
const PREFIX = 's='

// payload marker: 'z' — deflate-raw + base64url, 'j' — plain JSON in base64url (no CompressionStream)
const hasCompression = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined'

function toBase64Url(bytes: Uint8Array): string {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(s: string): Uint8Array {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream))
  return new Uint8Array(await out.arrayBuffer())
}

/** State without random ids (they only bloat the link); the priority item is kept by its slot index. */
function compact(s: AppState) {
  return {
    version: s.version,
    inventory: s.inventory,
    capacity: s.capacity,
    maxExchanges: s.maxExchanges,
    autoSolve: s.autoSolve,
    recipes: s.recipes.map(({ id: _, ...r }) => r),
    custom: s.custom,
    items: s.items.map(({ id: _, ...i }) => i),
    priority: s.items.findIndex((i) => i.id === s.priorityId),
  }
}

export async function encodeState(s: AppState): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(compact(s)))
  if (hasCompression()) return 'z' + toBase64Url(await pipe(json, new CompressionStream('deflate-raw')))
  return 'j' + toBase64Url(json)
}

export async function decodeState(data: string): Promise<AppState | null> {
  try {
    let bytes = fromBase64Url(data.slice(1))
    if (data[0] === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'))
    else if (data[0] !== 'j') return null
    const raw = JSON.parse(new TextDecoder().decode(bytes))
    const parsed = parseState(raw)
    if (!parsed) return null
    const prio = Number.isInteger(raw.priority) ? parsed.items[raw.priority] : undefined
    parsed.priorityId = prio?.id ?? null
    return parsed
  } catch {
    return null
  }
}

/** Link to this page that opens with the given state. */
export async function shareUrl(s: AppState, base = location.href): Promise<string> {
  const url = new URL(base)
  url.hash = PREFIX + (await encodeState(s))
  return url.toString()
}

/** Shared data from the current address, if the page was opened from a shared link. */
export function sharedData(hash = location.hash): string | null {
  const h = hash.replace(/^#/, '')
  return h.startsWith(PREFIX) && h.length > PREFIX.length + 1 ? h.slice(PREFIX.length) : null
}

/** Remove the shared data from the address bar (so a reload doesn't overwrite later edits). */
export function clearSharedHash() {
  history.replaceState(null, '', location.pathname + location.search)
}
