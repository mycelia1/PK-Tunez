import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronLeft, Menu } from 'lucide-react-native'
import { usePhoneSession } from '../usePhoneSession'
import { useAppTheme } from '../theme/ThemeContext'
import { AppLogo } from './AppLogo'

export function AppHeader({ onMenu, onBack }: { onMenu?: () => void; onBack?: () => void }) {
  const insets = useSafeAreaInsets()
  const { message } = usePhoneSession()
  const { colors, fonts } = useAppTheme()
  const styles = makeStyles(colors, fonts)
  return (
    <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
      <View style={styles.row}>
        {onBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={onBack}
            style={styles.iconButton}
          >
            <ChevronLeft color={colors.papaya} size={24} />
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open menu"
            onPress={onMenu}
            style={styles.iconButton}
          >
            <Menu color={colors.papaya} size={24} />
          </Pressable>
        )}
        <AppLogo size={36} />
        <View style={styles.iconButton} />
      </View>
      <Text style={styles.message}>{message}</Text>
    </View>
  )
}

function makeStyles(
  colors: ReturnType<typeof useAppTheme>['colors'],
  fonts: ReturnType<typeof useAppTheme>['fonts']
) {
  return StyleSheet.create({
    header: {
      backgroundColor: colors.card,
      borderBottomColor: colors.border,
      borderBottomWidth: 1,
      gap: 8,
      paddingBottom: 12,
      paddingHorizontal: 12
    },
    row: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between'
    },
    iconButton: {
      alignItems: 'center',
      height: 40,
      justifyContent: 'center',
      width: 40
    },
    message: {
      color: colors.mutedForeground,
      fontFamily: fonts.body,
      fontSize: 15,
      paddingHorizontal: 4
    }
  })
}
