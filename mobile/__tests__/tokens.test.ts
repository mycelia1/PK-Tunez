import { colors } from '../src/theme/tokens'

test('copies the Forsyth Automation site colors', () => {
  expect(colors.ink).toBe('#080510')
  expect(colors.background).toBe('#0b0613')
  expect(colors.papaya).toBe('#eaf0f6')
  expect(colors.teal).toBe('#00eaff')
  expect(colors.tangerine).toBe('#ff29b8')
  expect(colors.card).toBe('#110b1e')
  expect(colors.mutedForeground).toBe('#9099ad')
  expect(colors.border).toBe('#15b2c1')
})
