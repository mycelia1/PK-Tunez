import { useEffect } from 'react'
import { Pressable, StyleSheet, Text } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming
} from 'react-native-reanimated'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { ui } from './theme/ui'
import { colors } from './theme/tokens'

export const randomGlowStops = [
  { offset: '0', color: colors.teal },
  { offset: '0.5', color: colors.tangerine },
  { offset: '1', color: colors.brandy }
] as const

/** The Library and Phone random buttons. A slow color wash sits under a dark veil so the label stays readable. */
export function RandomGlowButton({
  label,
  disabled,
  onPress
}: {
  label: string
  disabled?: boolean
  onPress: () => void
}) {
  const pulse = useSharedValue(0)

  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1, {
        duration: 2800,
        easing: Easing.inOut(Easing.sin),
        reduceMotion: ReduceMotion.System
      }),
      -1,
      true
    )
    return () => cancelAnimation(pulse)
  }, [pulse])

  const glow = useAnimatedStyle(() => ({
    opacity: 0.55 + pulse.value * 0.45
  }))

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, disabled ? ui.buttonDisabled : null]}
    >
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, glow]}>
        <Svg height="100%" width="100%">
          <Defs>
            <LinearGradient id="randomGlow" x1="0" y1="0" x2="1" y2="1">
              {randomGlowStops.map((stop) => (
                <Stop key={stop.color} offset={stop.offset} stopColor={stop.color} />
              ))}
            </LinearGradient>
          </Defs>
          <Rect fill="url(#randomGlow)" height="100%" width="100%" />
        </Svg>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.veil]} />
      <Text style={ui.buttonText}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    backgroundColor: colors.ink,
    borderColor: colors.buttonBorder,
    borderWidth: 1,
    justifyContent: 'center',
    overflow: 'hidden',
    paddingHorizontal: 16,
    paddingVertical: 14
  },
  veil: { backgroundColor: colors.overlay }
})
