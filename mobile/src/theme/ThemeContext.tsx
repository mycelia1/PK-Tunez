import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { DEFAULT_UI_THEME, normalizeTheme, type UiTheme } from '../../../src/shared/uiTheme'
import { usePhoneSession } from '../usePhoneSession'
import { MOBILE_THEMES, type MobileTheme } from './themes'

const ThemeContext = createContext<MobileTheme>(MOBILE_THEMES[DEFAULT_UI_THEME])

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { state } = usePhoneSession()
  const theme = normalizeTheme(state.theme)
  const value = useMemo(() => MOBILE_THEMES[theme], [theme])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useAppTheme(): MobileTheme {
  return useContext(ThemeContext)
}

export function useThemeId(): UiTheme {
  return useAppTheme().id
}
