import { useEffect, useRef, useState } from 'react'
import { Image, View } from 'react-native'
import {
  cachedCoverArt,
  clearCoverArtCache,
  coverArtCacheKey,
  coverArtGeneration,
  coverArtSource,
  jpegDataUri,
  storeCoverArt,
  watchCoverArt
} from './coverArt'
import { usePhoneSession } from './usePhoneSession'
import { useAppTheme } from './theme/ThemeContext'

export { clearCoverArtCache }

/** Album art from the home server. A plain square stands in when the file has none. */
export function CoverThumb({ trackId, size = 44 }: { trackId: string; size?: number }) {
  const { homeBase, state } = usePhoneSession()
  const { colors } = useAppTheme()
  const request = coverArtSource(homeBase, state.token, trackId)
  const cacheKey = request ? coverArtCacheKey(request.uri, request.headers.authorization) : ''
  const requestRef = useRef(request)
  requestRef.current = request
  const [artTick, setArtTick] = useState(coverArtGeneration)
  const [uri, setUri] = useState<string | null>(cacheKey ? (cachedCoverArt(cacheKey) ?? null) : null)

  useEffect(() => watchCoverArt(() => setArtTick(coverArtGeneration())), [])

  useEffect(() => {
    const current = requestRef.current
    if (!current || !cacheKey) {
      setUri(null)
      return
    }
    const hit = cachedCoverArt(cacheKey)
    if (hit) {
      setUri(hit)
      return
    }
    let active = true
    void (async () => {
      try {
        const response = await fetch(current.uri, { headers: current.headers })
        if (!response.ok) throw new Error('no art')
        const bytes = new Uint8Array(await response.arrayBuffer())
        if (bytes.length < 3 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error('not jpeg')
        const next = jpegDataUri(bytes)
        storeCoverArt(cacheKey, next)
        if (active) setUri(next)
      } catch {
        if (active) setUri(null)
      }
    })()
    return () => {
      active = false
    }
  }, [artTick, cacheKey])

  const style = { backgroundColor: colors.muted, height: size, width: size }
  if (!uri) return <View accessibilityLabel="No album art" style={style} />
  return <Image accessibilityLabel="Album art" source={{ uri }} style={style} />
}
