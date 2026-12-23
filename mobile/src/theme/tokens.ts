/** Hex copies of the Forsyth Automation site tokens in frontend/app/globals.css. */
export const colors = {
  ink: '#080510',
  background: '#0b0613',
  papaya: '#eaf0f6',
  teal: '#00eaff',
  tangerine: '#ff29b8',
  brandy: '#6118aa',
  card: '#110b1e',
  muted: '#181127',
  mutedForeground: '#9099ad',
  border: '#15b2c1',
  overlay: 'rgba(8, 5, 16, 0.72)',
  buttonBorder: 'rgba(0, 234, 255, 0.55)',
  cardBorder: 'rgba(0, 234, 255, 0.28)'
} as const

/** PostScript names. The same strings are the Android font file names. */
export const fonts = {
  heading: 'Orbitron-Regular',
  headingMedium: 'Orbitron-Medium',
  headingSemi: 'Orbitron-SemiBold',
  headingBold: 'Orbitron-Bold',
  body: 'Rajdhani-Regular',
  bodyMedium: 'Rajdhani-Medium',
  bodySemi: 'Rajdhani-SemiBold',
  bodyBold: 'Rajdhani-Bold'
} as const

export type ThemeColors = { [K in keyof typeof colors]: string }
export type ThemeFonts = { [K in keyof typeof fonts]: string }
