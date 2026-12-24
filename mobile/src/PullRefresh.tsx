import { RefreshControl } from 'react-native'
import type { ThemeColors } from './theme/tokens'
import { colors as defaultColors } from './theme/tokens'

/**
 * Returns a real RefreshControl element.
 * Android ScrollView clones this element and puts list children into refreshControl.
 * A wrapper component drops those children and empties the lists.
 * This helper stays free of hooks so Mix can skip it while a row is dragged.
 */
export function pullRefreshControl(
  refreshing: boolean,
  onRefresh: () => void,
  label: string,
  palette: ThemeColors = defaultColors
) {
  return (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      tintColor={palette.teal}
      colors={[palette.teal]}
      progressBackgroundColor={palette.card}
      accessibilityLabel={label}
    />
  )
}
