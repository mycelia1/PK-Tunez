import { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { PhoneMixTrack } from '../../src/shared/serverProtocol'
import { moveItem } from '../../src/shared/moveItem'
import { CoverThumb } from './CoverThumb'
import { useAppTheme } from './theme/ThemeContext'

const ROW = 48

interface MixTracksProps {
  tracks: PhoneMixTrack[]
  onCommit: (trackIds: string[]) => void
  onRemove: (trackId: string) => void
  onDragChange: (active: boolean) => void
}

/** Long-press a row, then drag it. The new order is saved when the finger lifts. */
export function MixTracks({ tracks, onCommit, onRemove, onDragChange }: MixTracksProps) {
  const { colors, fonts } = useAppTheme()
  const styles = makeStyles(colors, fonts)
  const [order, setOrder] = useState(tracks)
  const orderRef = useRef(tracks)
  const baseRef = useRef(tracks)
  const fromRef = useRef(0)
  const startY = useRef(0)
  const lifted = useRef(false)
  const suppressRemove = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [dragIndex, setDragIndex] = useState<number | null>(null)

  useEffect(() => {
    if (lifted.current) return
    orderRef.current = tracks
    setOrder(tracks)
  }, [tracks])

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }

  const begin = (index: number, pageY: number) => {
    fromRef.current = index
    startY.current = pageY
    clearTimer()
    timer.current = setTimeout(() => {
      lifted.current = true
      baseRef.current = orderRef.current.slice()
      setDragIndex(index)
      onDragChange(true)
    }, 350)
  }

  const move = (pageY: number) => {
    const dy = pageY - startY.current
    if (!lifted.current) {
      if (Math.abs(dy) > 10) clearTimer()
      return
    }
    const last = baseRef.current.length - 1
    const to = Math.min(last, Math.max(0, fromRef.current + Math.round(dy / ROW)))
    const next = moveItem(baseRef.current, fromRef.current, to)
    orderRef.current = next
    setOrder(next)
    setDragIndex(to)
  }

  const finish = (commit: boolean) => {
    clearTimer()
    const wasLifted = lifted.current
    lifted.current = false
    suppressRemove.current = wasLifted
    setDragIndex(null)
    onDragChange(false)
    if (!wasLifted || !commit) return
    const nextIds = orderRef.current.map((track) => track.trackId)
    const previousIds = baseRef.current.map((track) => track.trackId)
    const changed = nextIds.length !== previousIds.length || nextIds.some((id, index) => id !== previousIds[index])
    if (changed) onCommit(nextIds)
  }

  return (
    <View>
      {order.map((track, index) => (
        <View
          key={track.trackId}
          style={[styles.track, dragIndex === index ? styles.lifted : null]}
          onTouchStart={(event) => begin(index, event.nativeEvent.pageY)}
          onTouchMove={(event) => move(event.nativeEvent.pageY)}
          onTouchEnd={() => finish(true)}
          onTouchCancel={() => finish(false)}
        >
          <CoverThumb trackId={track.trackId} size={36} />
          <Text style={styles.trackText}>
            {track.title} · {track.artist}
          </Text>
          <Pressable
            onPress={() => {
              if (suppressRemove.current) {
                suppressRemove.current = false
                return
              }
              onRemove(track.trackId)
            }}
          >
            <Text style={styles.link}>Remove</Text>
          </Pressable>
        </View>
      ))}
    </View>
  )
}

function makeStyles(
  colors: ReturnType<typeof useAppTheme>['colors'],
  fonts: ReturnType<typeof useAppTheme>['fonts']
) {
  return StyleSheet.create({
    track: {
      alignItems: 'center',
      borderBottomColor: colors.cardBorder,
      borderBottomWidth: 1,
      flexDirection: 'row',
      gap: 10,
      minHeight: ROW
    },
    lifted: { backgroundColor: colors.muted },
    trackText: { color: colors.papaya, flex: 1, fontFamily: fonts.bodyMedium, fontSize: 16 },
    link: { color: colors.teal, fontFamily: fonts.bodySemi, fontSize: 15 }
  })
}
