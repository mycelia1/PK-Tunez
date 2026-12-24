import { Pressable, StyleSheet, Switch, Text, View } from 'react-native'
import { DrawerContentScrollView, type DrawerContentComponentProps } from '@react-navigation/drawer'
import { Link2, X } from 'lucide-react-native'
import packageJson from '../../package.json'
import { THEME_LABELS, UI_THEMES, type UiTheme } from '../../../src/shared/uiTheme'
import { usePhoneSession } from '../usePhoneSession'
import { useAppTheme } from '../theme/ThemeContext'
import { AppLogo } from './AppLogo'

export function MenuDrawer({ navigation }: DrawerContentComponentProps) {
  const { state, persist } = usePhoneSession()
  const { colors, fonts } = useAppTheme()
  const styles = makeStyles(colors, fonts)
  return (
    <DrawerContentScrollView style={styles.drawer} contentContainerStyle={styles.content}>
      <View style={styles.topRow}>
        <Text style={styles.kicker}>Menu</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close menu"
          onPress={() => navigation.closeDrawer()}
          style={styles.close}
        >
          <X color={colors.papaya} size={22} />
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Pair"
        style={styles.row}
        onPress={() => {
          navigation.navigate('Main', { screen: 'Pair' })
          navigation.closeDrawer()
        }}
      >
        <Link2 color={colors.teal} size={18} />
        <Text style={styles.rowText}>Pair</Text>
      </Pressable>
      <View style={styles.themeBlock}>
        <Text style={styles.rowText}>Theme</Text>
        {UI_THEMES.map((id) => {
          const selected = state.theme === id
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={THEME_LABELS[id]}
              accessibilityState={{ selected }}
              style={[styles.themeOption, selected ? styles.themeOptionSelected : null]}
              onPress={() => {
                persist({ ...state, theme: id as UiTheme }).catch(() => undefined)
              }}
            >
              <Text style={styles.themeOptionText}>{THEME_LABELS[id]}</Text>
            </Pressable>
          )
        })}
      </View>
      <View style={[styles.row, styles.reportRow]}>
        <View style={styles.reportCopy}>
          <Text style={styles.rowText}>Save debug reports</Text>
          <Text style={styles.note}>
            When this is on, failed downloads and Sync all events save a report on this phone and on the home server.
          </Text>
        </View>
        <Switch
          accessibilityLabel="Save debug reports"
          value={state.saveDebugReports}
          trackColor={{ false: colors.muted, true: colors.teal }}
          thumbColor={colors.papaya}
          onValueChange={(saveDebugReports) => {
            persist({ ...state, saveDebugReports }).catch(() => undefined)
          }}
        />
      </View>
      <View style={styles.about}>
        <Text style={styles.kicker}>About</Text>
        <AppLogo size={64} />
        <Text style={styles.aboutVersion}>{packageJson.version}</Text>
      </View>
    </DrawerContentScrollView>
  )
}

function makeStyles(
  colors: ReturnType<typeof useAppTheme>['colors'],
  fonts: ReturnType<typeof useAppTheme>['fonts']
) {
  return StyleSheet.create({
    drawer: { backgroundColor: colors.card },
    content: { paddingBottom: 24, paddingHorizontal: 16, paddingTop: 8 },
    topRow: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 8
    },
    close: {
      alignItems: 'center',
      height: 40,
      justifyContent: 'center',
      width: 40
    },
    kicker: {
      color: colors.teal,
      fontFamily: fonts.headingSemi,
      fontSize: 11,
      letterSpacing: 2
    },
    row: {
      alignItems: 'center',
      borderBottomColor: colors.cardBorder,
      borderBottomWidth: 1,
      flexDirection: 'row',
      gap: 10,
      justifyContent: 'space-between',
      paddingVertical: 16
    },
    rowText: {
      color: colors.papaya,
      flex: 1,
      fontFamily: fonts.bodyMedium,
      fontSize: 18
    },
    themeBlock: {
      borderBottomColor: colors.cardBorder,
      borderBottomWidth: 1,
      gap: 8,
      paddingVertical: 16
    },
    themeOption: {
      borderColor: colors.cardBorder,
      borderWidth: 1,
      paddingHorizontal: 12,
      paddingVertical: 10
    },
    themeOptionSelected: {
      borderColor: colors.teal
    },
    themeOptionText: {
      color: colors.papaya,
      fontFamily: fonts.bodyMedium,
      fontSize: 16
    },
    reportRow: { alignItems: 'flex-start' },
    reportCopy: { flex: 1, gap: 6 },
    note: {
      color: colors.mutedForeground,
      fontFamily: fonts.body,
      fontSize: 14
    },
    about: { gap: 6, paddingTop: 28 },
    aboutVersion: {
      color: colors.mutedForeground,
      fontFamily: fonts.body,
      fontSize: 15
    }
  })
}
