const loaded = new Map<string, string>()
const listeners = new Set<() => void>()
let generation = 0

export function coverArtCacheKey(uri: string, authorization: string): string {
  return `${uri}\n${authorization}`
}

export function cachedCoverArt(key: string): string | undefined {
  return loaded.get(key)
}

export function storeCoverArt(key: string, uri: string): void {
  loaded.set(key, uri)
}

export function coverArtGeneration(): number {
  return generation
}

/** Drop cached album art so the next view fetches from the home server. */
export function clearCoverArtCache(): void {
  loaded.clear()
  generation += 1
  for (const listener of listeners) listener()
}

export function watchCoverArt(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Image request for album art stored on the home server. */
export function coverArtSource(
  base: string,
  token: string,
  trackId: string
): { uri: string; headers: { authorization: string } } | null {
  const root = base.trim().replace(/\/$/, '')
  const id = trackId.trim()
  const auth = token.trim()
  if (!root || !auth || !id) return null
  return {
    uri: `${root}/api/v1/tracks/${encodeURIComponent(id)}/art`,
    headers: { authorization: `Bearer ${auth}` }
  }
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

/** Data URI for a JPEG so the image view does not send its own request. */
export function jpegDataUri(bytes: Uint8Array): string {
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0
    const triple = (a << 16) | (b << 8) | c
    out += B64[(triple >> 18) & 63]
    out += B64[(triple >> 12) & 63]
    out += i + 1 < bytes.length ? B64[(triple >> 6) & 63] : '='
    out += i + 2 < bytes.length ? B64[triple & 63] : '='
  }
  return `data:image/jpeg;base64,${out}`
}
