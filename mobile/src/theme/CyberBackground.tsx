import { StyleSheet, View } from 'react-native'
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg'
import { colors } from './tokens'

/** Static ink field and cyan grid. Scan lines stay off. */
export function CyberBackground() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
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
