import { Pressable, StyleSheet, Switch, Text, View } from 'react-native'
import { DrawerContentScrollView, type DrawerContentComponentProps } from '@react-navigation/drawer'
import { Link2, X } from 'lucide-react-native'
import packageJson from '../../package.json'
import { usePhoneSession } from '../usePhoneSession'
import { colors, fonts } from '../theme/tokens'

export function MenuDrawer({ navigation }: DrawerContentComponentProps) {
  const { state, persist, downloadError, onSaveReport } = usePhoneSession()
  const reportReady = downloadError.trim().length > 0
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
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Save debug report"
        accessibilityState={{ disabled: !reportReady }}
        disabled={!reportReady}
        style={[styles.row, reportReady ? null : styles.disabled]}
        onPress={() => {
          onSaveReport().catch(() => undefined)
        }}
      >
        <Text style={styles.rowText}>Save debug report</Text>
      </Pressable>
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
  disabled: { opacity: 0.4 },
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
