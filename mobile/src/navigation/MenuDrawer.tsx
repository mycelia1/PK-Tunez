import { Pressable, StyleSheet, Switch, Text, View } from 'react-native'
import { DrawerContentScrollView, type DrawerContentComponentProps } from '@react-navigation/drawer'
import { Link2, X } from 'lucide-react-native'
import packageJson from '../../package.json'
import { usePhoneSession } from '../usePhoneSession'
import { colors, fonts } from '../theme/tokens'

export function MenuDrawer({ navigation }: DrawerContentComponentProps) {
  const { state, persist } = usePhoneSession()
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
      <View style={styles.row}>
        <Text style={styles.rowText}>Auto-sync</Text>
        <Switch
          accessibilityLabel="Auto-sync"
          value={state.autoSync}
          trackColor={{ false: colors.muted, true: colors.teal }}
          thumbColor={colors.papaya}
          onValueChange={(autoSync) => {
            persist({ ...state, autoSync }).catch(() => undefined)
          }}
        />
      </View>
      <View style={[styles.row, styles.reportRow]}>
        <View style={styles.reportCopy}>
          <Text style={styles.rowText}>Save debug reports</Text>
          <Text style={styles.note}>
            When this is on, each failed download saves its error text on this phone and on the home server.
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
        <Text style={styles.aboutName}>PK-Tunez</Text>
        <Text style={styles.aboutVersion}>{packageJson.version}</Text>
      </View>
    </DrawerContentScrollView>
  )
}

const styles = StyleSheet.create({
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
  reportRow: { alignItems: 'flex-start' },
  reportCopy: { flex: 1, gap: 6 },
  note: {
    color: colors.mutedForeground,
    fontFamily: fonts.body,
    fontSize: 14
  },
  about: { gap: 6, paddingTop: 28 },
  aboutName: {
    color: colors.papaya,
    fontFamily: fonts.heading,
    fontSize: 20
  },
  aboutVersion: {
    color: colors.mutedForeground,
    fontFamily: fonts.body,
    fontSize: 15
  }
})
