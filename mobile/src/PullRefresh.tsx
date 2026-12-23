import { RefreshControl } from 'react-native'
import { useAppTheme } from './theme/ThemeContext'

export function pullRefreshControl(
  refreshing: boolean,
  onRefresh: () => void,
  label: string
) {
  return <ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} label={label} />
}

function ThemedRefreshControl({
  refreshing,
  onRefresh,
  label
}: {
  refreshing: boolean
  onRefresh: () => void
  label: string
}) {
  const { colors } = useAppTheme()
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
