import { useMemo } from 'react'
import { StyleSheet } from 'react-native'
import { useAppTheme } from './ThemeContext'
import { colors, fonts, type ThemeColors, type ThemeFonts } from './tokens'

export function makeUi(palette: ThemeColors, type: ThemeFonts) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      gap: 10,
      paddingHorizontal: 16,
      paddingTop: 12
    },
    input: {
      backgroundColor: palette.card,
      borderColor: palette.border,
      borderWidth: 1,
      color: palette.papaya,
      fontFamily: type.bodyMedium,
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
      color: palette.mutedForeground,
      fontFamily: type.body,
      fontSize: 15
    },
    link: {
      color: palette.teal,
      fontFamily: type.bodySemi,
      fontSize: 15
    },
    button: {
      alignItems: 'center',
      backgroundColor: palette.ink,
      borderColor: palette.buttonBorder,
      borderWidth: 1,
      paddingHorizontal: 16,
      paddingVertical: 14
    },
    buttonDisabled: { opacity: 0.45 },
    buttonText: {
      color: palette.teal,
      fontFamily: type.headingSemi,
      fontSize: 12,
      letterSpacing: 2,
      textTransform: 'uppercase'
    },
    track: {
      alignItems: 'center',
      backgroundColor: palette.card,
      borderColor: palette.cardBorder,
      borderWidth: 1,
      flexDirection: 'row',
      gap: 10,
      marginBottom: 8,
      paddingHorizontal: 12,
      paddingVertical: 12
    },
    trackText: { flex: 1 },
    trackTitle: {
      color: palette.papaya,
      fontFamily: type.bodyMedium,
      fontSize: 16
    },
    dot: { borderRadius: 7, height: 14, width: 14 },
    synced: { backgroundColor: palette.teal },
    unsynced: { backgroundColor: palette.mutedForeground }
  })
}

/** Forsyth styles kept for any caller that still reads the default look. */
export const ui = makeUi(colors, fonts)

export function useUi() {
  const { colors: palette, fonts: type } = useAppTheme()
  return useMemo(() => makeUi(palette, type), [palette, type])
}
