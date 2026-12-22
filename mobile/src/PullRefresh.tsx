import { RefreshControl } from 'react-native'
import { colors } from './theme/tokens'

export function pullRefreshControl(
  refreshing: boolean,
  onRefresh: () => void,
  label: string
) {
  return (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      tintColor={colors.teal}
      colors={[colors.teal]}
      progressBackgroundColor={colors.card}
      accessibilityLabel={label}
    />
  )
}
