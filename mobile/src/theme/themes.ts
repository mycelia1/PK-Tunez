import type { UiTheme } from '../../../src/shared/uiTheme'
import { colors, fonts, type ThemeColors, type ThemeFonts } from './tokens'

const snesFonts: ThemeFonts = {
  heading: 'PressStart2P-Regular',
  headingMedium: 'PressStart2P-Regular',
  headingSemi: 'PressStart2P-Regular',
  headingBold: 'PressStart2P-Regular',
  body: 'VT323-Regular',
  bodyMedium: 'VT323-Regular',
  bodySemi: 'VT323-Regular',
  bodyBold: 'VT323-Regular'
}

const earthboundColors: ThemeColors = {
  ink: '#1a1a1a',
  background: '#4d8cff',
  papaya: '#1a1a1a',
  teal: '#ffd23f',
  tangerine: '#ff7eb6',
  brandy: '#4d8cff',
  card: '#ffffff',
  muted: '#eef4ff',
  mutedForeground: '#5a6478',
  border: '#1a1a1a',
  overlay: 'rgba(26, 26, 26, 0.45)',
  buttonBorder: '#1a1a1a',
  cardBorder: '#1a1a1a'
}

const dk64Colors: ThemeColors = {
  ink: '#1a1208',
  background: '#2d6b3a',
  papaya: '#1a1208',
  teal: '#f5d76e',
  tangerine: '#e85d4c',
  brandy: '#228b22',
  card: '#fff8e7',
  muted: '#e8f0d8',
  mutedForeground: '#5c4a32',
  border: '#1a1208',
  overlay: 'rgba(26, 18, 8, 0.5)',
  buttonBorder: '#1a1208',
  cardBorder: '#1a1208'
}

export interface MobileTheme {
  id: UiTheme
  colors: ThemeColors
  fonts: ThemeFonts
  statusBar: 'light-content' | 'dark-content'
  grid: boolean
}

export const MOBILE_THEMES: Record<UiTheme, MobileTheme> = {
  forsyth: {
    id: 'forsyth',
    colors,
    fonts,
    statusBar: 'light-content',
    grid: true
  },
  earthbound: {
    id: 'earthbound',
    colors: earthboundColors,
    fonts: snesFonts,
    statusBar: 'dark-content',
    grid: false
  },
  dk64: {
    id: 'dk64',
    colors: dk64Colors,
    fonts: snesFonts,
    statusBar: 'dark-content',
    grid: false
  }
}
