import { DEFAULT_UI_THEME, normalizeTheme, UI_THEMES } from '../../src/shared/uiTheme'
import { MOBILE_THEMES } from '../src/theme/themes'
import { colors } from '../src/theme/tokens'

test('the phone offers the same three themes as the home server', () => {
  expect(UI_THEMES).toEqual(['forsyth', 'earthbound', 'dk64'])
  expect(DEFAULT_UI_THEME).toBe('forsyth')
  expect(normalizeTheme(undefined)).toBe('forsyth')
  expect(normalizeTheme('earthbound')).toBe('earthbound')
})

test('forsyth keeps the current phone palette and type', () => {
  expect(MOBILE_THEMES.forsyth.colors).toEqual(colors)
  expect(MOBILE_THEMES.forsyth.fonts.heading).toBe('Orbitron-Regular')
  expect(MOBILE_THEMES.forsyth.fonts.body).toBe('Rajdhani-Regular')
  expect(MOBILE_THEMES.forsyth.grid).toBe(true)
})

test('earthbound and dk64 change palette and type only', () => {
  expect(MOBILE_THEMES.earthbound.colors.background).toBe('#4d8cff')
  expect(MOBILE_THEMES.earthbound.colors.teal).toBe('#ffd23f')
  expect(MOBILE_THEMES.earthbound.fonts.body).toBe('VT323-Regular')
  expect(MOBILE_THEMES.dk64.colors.background).toBe('#2d6b3a')
  expect(MOBILE_THEMES.dk64.fonts.heading).toBe('PressStart2P-Regular')
  expect(MOBILE_THEMES.earthbound.grid).toBe(false)
  expect(MOBILE_THEMES.dk64.grid).toBe(false)
})
