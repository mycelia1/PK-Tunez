import { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { PhoneMixTrack } from '../../src/shared/serverProtocol'
import { moveItem } from '../../src/shared/moveItem'

const ROW = 48

interface MixTracksProps {
  tracks: PhoneMixTrack[]
  onCommit: (trackIds: string[]) => void
  onRemove: (trackId: string) => void
  onDragChange: (active: boolean) => void
}

/** Long-press a row, then drag it. The new order is saved when the finger lifts. */
export function MixTracks({ tracks, onCommit, onRemove, onDragChange }: MixTracksProps) {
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
    <View
      onTouchStart={(event) => {
        if (orderRef.current.length === 0) return
        const last = orderRef.current.length - 1
        const index = Math.min(last, Math.max(0, Math.floor(event.nativeEvent.locationY / ROW)))
        fromRef.current = index
        startY.current = event.nativeEvent.pageY
        clearTimer()
        timer.current = setTimeout(() => {
          lifted.current = true
          baseRef.current = orderRef.current
          setDragIndex(fromRef.current)
          onDragChange(true)
        }, 350)
      }}
      onTouchMove={(event) => {
        const dy = event.nativeEvent.pageY - startY.current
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
      }}
      onTouchEnd={() => finish(true)}
      onTouchCancel={() => finish(false)}
    >
      {order.map((track, index) => (
        <View key={track.trackId} style={[styles.track, dragIndex === index ? styles.lifted : null]}>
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

const styles = StyleSheet.create({
  track: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: ROW },
  lifted: { backgroundColor: '#2c3644' },
  trackText: { flex: 1, color: '#f4e7c5' },
  link: { color: '#e2b33c', fontWeight: '700' }
})
