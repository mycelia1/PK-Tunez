import { useEffect, useState } from 'react'
import { Image, View } from 'react-native'
import { coverArtSource, jpegDataUri } from './coverArt'
import { usePhoneSession } from './usePhoneSession'
import { colors } from './theme/tokens'

const loaded = new Map<string, string>()

/** Album art from the home server. A plain square stands in when the file has none. */
export function CoverThumb({ trackId, size = 44 }: { trackId: string; size?: number }) {
  const { homeBase, state } = usePhoneSession()
  const request = coverArtSource(homeBase, state.token, trackId)
  const cacheKey = request ? `${request.uri}\n${request.headers.authorization}` : ''
  const [uri, setUri] = useState<string | null>(cacheKey ? (loaded.get(cacheKey) ?? null) : null)

  useEffect(() => {
    if (!request || !cacheKey) {
      setUri(null)
      return
    }
    const hit = loaded.get(cacheKey)
    if (hit) {
      setUri(hit)
      return
    }
    let active = true
    void (async () => {
      try {
        const response = await fetch(request.uri, { headers: request.headers })
        if (!response.ok) throw new Error('no art')
        const bytes = new Uint8Array(await response.arrayBuffer())
        if (bytes.length < 3 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error('not jpeg')
        const next = jpegDataUri(bytes)
        loaded.set(cacheKey, next)
        if (active) setUri(next)
      } catch {
        if (active) setUri(null)
      }
    })()
    return () => {
      active = false
    }
  }, [cacheKey])

  const style = { backgroundColor: colors.muted, height: size, width: size }
  if (!uri) return <View accessibilityLabel="No album art" style={style} />
  return <Image accessibilityLabel="Album art" source={{ uri }} style={style} />
}
