/** Visual skin for the phone app. Desktop keeps its own EarthBound / DK64 setting. */
export type UiTheme = 'earthbound' | 'dk64' | 'forsyth'

export const UI_THEMES: UiTheme[] = ['forsyth', 'earthbound', 'dk64']

export const THEME_LABELS: Record<UiTheme, string> = {
  forsyth: 'Forsyth (Cyber)',
  earthbound: 'EarthBound (SNES)',
  dk64: 'Donkey Kong Country (SNES)'
}

/** Fresh installs and missing theme values use the Forsyth look. */
export const DEFAULT_UI_THEME: UiTheme = 'forsyth'

export function isUiTheme(value: unknown): value is UiTheme {
  return value === 'earthbound' || value === 'dk64' || value === 'forsyth'
}

export function normalizeTheme(value: unknown): UiTheme {
  return isUiTheme(value) ? value : DEFAULT_UI_THEME
}
