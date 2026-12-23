import { StyleSheet } from 'react-native'
import { colors, fonts } from './tokens'

export const ui = StyleSheet.create({
  screen: {
    flex: 1,
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12
  },
  input: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    color: colors.papaya,
    fontFamily: fonts.bodyMedium,
    fontSize: 16,
    padding: 12
  },
  grow: { flex: 1 },
  refreshList: { flexGrow: 1 },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between'
  },
  label: {
    color: colors.mutedForeground,
    fontFamily: fonts.body,
    fontSize: 15
  },
  link: {
    color: colors.teal,
    fontFamily: fonts.bodySemi,
    fontSize: 15
  },
  button: {
    alignItems: 'center',
    backgroundColor: colors.ink,
    borderColor: colors.buttonBorder,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14
  },
  buttonDisabled: { opacity: 0.45 },
  buttonText: {
    color: colors.teal,
    fontFamily: fonts.headingSemi,
    fontSize: 12,
    letterSpacing: 2,
    textTransform: 'uppercase'
  },
  track: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.cardBorder,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 12
  },
  trackText: { flex: 1 },
  trackTitle: {
    color: colors.papaya,
    fontFamily: fonts.bodyMedium,
    fontSize: 16
  },
  dot: { borderRadius: 7, height: 14, width: 14 },
  synced: { backgroundColor: colors.teal },
  unsynced: { backgroundColor: colors.mutedForeground }
})
