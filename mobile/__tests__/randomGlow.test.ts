import { randomGlowStops } from '../src/RandomGlowButton'
import { colors } from '../src/theme/tokens'

test('the random button wash uses teal, tangerine, and brandy', () => {
  expect(randomGlowStops.map((stop) => stop.color)).toEqual([
    colors.teal,
    colors.tangerine,
    colors.brandy
  ])
  expect(randomGlowStops.map((stop) => stop.offset)).toEqual(['0', '0.5', '1'])
})
