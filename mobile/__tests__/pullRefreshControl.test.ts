import { RefreshControl } from 'react-native'
import { pullRefreshControl } from '../src/PullRefresh'
import { MOBILE_THEMES } from '../src/theme/themes'

test('pullRefreshControl returns a real RefreshControl', () => {
  const control = pullRefreshControl(false, () => undefined, 'Refresh Phone')
  expect(control.type).toBe(RefreshControl)
  expect(control.props.accessibilityLabel).toBe('Refresh Phone')
})

test('pullRefreshControl uses the active theme colors', () => {
  const control = pullRefreshControl(
    true,
    () => undefined,
    'Refresh Library',
    MOBILE_THEMES.earthbound.colors
  )
  expect(control.type).toBe(RefreshControl)
  expect(control.props.tintColor).toBe(MOBILE_THEMES.earthbound.colors.teal)
  expect(control.props.progressBackgroundColor).toBe(MOBILE_THEMES.earthbound.colors.card)
})
