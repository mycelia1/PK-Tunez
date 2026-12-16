import { useEffect, useState } from 'react'
import { Image, View } from 'react-native'
import { coverArtSource } from './coverArt'
import { usePhoneSession } from './usePhoneSession'
import { colors } from './theme/tokens'

/** Album art from the home server. A plain square stands in when the file has none. */
export function CoverThumb({ trackId, size = 44 }: { trackId: string; size?: number }) {
  const { homeBase, state } = usePhoneSession()
  const source = coverArtSource(homeBase, state.token, trackId)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [source?.uri])

  const style = { backgroundColor: colors.muted, height: size, width: size }
  if (!source || failed) {
    return <View accessibilityLabel="No album art" style={style} />
  }
  return (
    <Image
      accessibilityLabel="Album art"
      source={source}
      style={style}
      onError={() => setFailed(true)}
    />
  )
}
