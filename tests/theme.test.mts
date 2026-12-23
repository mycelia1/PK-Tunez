import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  DEFAULT_UI_THEME,
  isUiTheme,
  normalizeTheme,
  THEME_LABELS,
  UI_THEMES
} from '../src/shared/uiTheme.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function read(relativePath: string): string {
  return readFileSync(join(root, relativePath), 'utf8')
}

test('theme ids include forsyth, earthbound, and dk64', () => {
  assert.deepEqual(UI_THEMES, ['forsyth', 'earthbound', 'dk64'])
  assert.equal(THEME_LABELS.forsyth, 'Forsyth (Cyber)')
  assert.equal(THEME_LABELS.earthbound, 'EarthBound (SNES)')
  assert.equal(THEME_LABELS.dk64, 'Donkey Kong Country (SNES)')
  assert.equal(isUiTheme('forsyth'), true)
  assert.equal(isUiTheme('earthbound'), true)
  assert.equal(isUiTheme('dk64'), true)
  assert.equal(isUiTheme('neon'), false)
})

test('saved earthbound and dk64 stay, and a missing theme becomes forsyth', () => {
  assert.equal(DEFAULT_UI_THEME, 'forsyth')
  assert.equal(normalizeTheme('earthbound'), 'earthbound')
  assert.equal(normalizeTheme('dk64'), 'dk64')
  assert.equal(normalizeTheme('forsyth'), 'forsyth')
  assert.equal(normalizeTheme(undefined), 'forsyth')
  assert.equal(normalizeTheme('neon'), 'forsyth')
})

test('desktop settings default to forsyth and keep a saved earthbound theme', () => {
  const settings = read('src/main/settings.ts')
  assert.match(settings, /theme: DEFAULT_UI_THEME/)
  assert.match(settings, /normalizeTheme\(merged\.theme\)/)
  assert.match(settings, /normalizeTheme\(next\.theme\)/)
})

test('forsyth copy and sprites reuse the EarthBound set', () => {
  const themes = read('src/renderer/src/theme/themes.ts')
  assert.match(themes, /forsyth: EARTHBOUND_SPRITES/)
  assert.match(themes, /forsyth: EARTHBOUND_COPY/)
  assert.match(themes, /earthbound: EARTHBOUND_COPY/)
})

test('forsyth CSS tokens match the mobile palette', () => {
  const css = read('src/renderer/src/theme/variables.css')
  const forsyth = css.split("[data-theme='earthbound']")[0]
  assert.match(forsyth, /--eb-sky: #0b0613/)
  assert.match(forsyth, /--eb-yellow: #00eaff/)
  assert.match(forsyth, /--eb-pink: #ff29b8/)
  assert.match(forsyth, /--eb-dialog-bg: #110b1e/)
  assert.match(forsyth, /--eb-outline: #eaf0f6/)
  assert.match(forsyth, /--font-heading: 'Orbitron'/)
  assert.match(forsyth, /--font-body: 'Rajdhani'/)
})

test('desktop starts on forsyth and the PSI menu lists all three themes', () => {
  const html = read('src/renderer/index.html')
  const app = read('src/renderer/src/App.tsx')
  const menu = read('src/renderer/src/components/PsiMenu.tsx')
  assert.match(html, /data-theme="forsyth"/)
  assert.match(app, /theme: 'forsyth'/)
  assert.match(menu, /UI_THEMES\.map/)
  assert.match(menu, /THEME_LABELS\[id\]/)
})

test('forsyth keeps selected download modes readable', () => {
  const css = read('src/renderer/src/theme/global.css')
  assert.match(css, /\[data-theme='forsyth'\] \.psychic-signal__mode--active/)
  assert.match(css, /color: #080510/)
})

test('earthbound and dk64 palettes stay unchanged', () => {
  const css = read('src/renderer/src/theme/variables.css')
  assert.match(css, /\[data-theme='earthbound'\][\s\S]*--eb-sky: #4d8cff/)
  assert.match(css, /\[data-theme='earthbound'\][\s\S]*--eb-yellow: #ffd23f/)
  assert.match(css, /\[data-theme='dk64'\][\s\S]*--eb-sky: #2d6b3a/)
  assert.match(css, /\[data-theme='dk64'\][\s\S]*--btn-green: #228b22/)
})
