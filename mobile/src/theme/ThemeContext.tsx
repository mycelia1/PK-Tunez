import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { DEFAULT_UI_THEME, normalizeTheme, type UiTheme } from '../../../src/shared/uiTheme'
import { usePhoneSession } from '../usePhoneSession'
import { MOBILE_THEMES, type MobileTheme } from './themes'

const FORSYTH_THEME = MOBILE_THEMES[DEFAULT_UI_THEME]

const ThemeContext = createContext<MobileTheme>(FORSYTH_THEME)

function readThemeId(value: unknown): UiTheme {
  try {
    return normalizeTheme(value)
  } catch {
    return DEFAULT_UI_THEME
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { state } = usePhoneSession()
  const theme = readThemeId(state.theme)
  const value = useMemo(() => MOBILE_THEMES[theme] ?? FORSYTH_THEME, [theme])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

/** Returns the Forsyth look when the theme context is missing. */
export function useAppTheme(): MobileTheme {
  const value = useContext(ThemeContext)
  return value ?? FORSYTH_THEME
}

export function useThemeId(): UiTheme {
  return useAppTheme().id
}
