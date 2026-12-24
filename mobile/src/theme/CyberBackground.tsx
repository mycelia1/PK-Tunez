import { StyleSheet, View } from 'react-native'
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg'
import { useAppTheme } from './ThemeContext'

/** Static field. Forsyth draws the cyan grid. Other themes use a solid fill. */
export function CyberBackground() {
  const { colors, grid } = useAppTheme()
  if (!grid) {
    return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]} />
  }
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]}>
      <Svg height="100%" width="100%">
        <Defs>
          <Pattern height={48} id="pkGrid" patternUnits="userSpaceOnUse" width={48}>
            <Path
              d="M48 0 H0 V48"
              fill="none"
              stroke={colors.teal}
              strokeOpacity={0.14}
              strokeWidth={1}
            />
          </Pattern>
        </Defs>
        <Rect fill="url(#pkGrid)" height="100%" width="100%" />
      </Svg>
    </View>
  )
}
