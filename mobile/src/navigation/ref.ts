import { createNavigationContainerRef } from '@react-navigation/native'
import type { DrawerParamList, TabParamList } from './types'

export const navigationRef = createNavigationContainerRef<DrawerParamList>()

let pendingTab: keyof TabParamList | null = null

export function openTab(name: keyof TabParamList) {
  pendingTab = name
  flushPendingTab()
}

export function flushPendingTab() {
  if (!pendingTab || !navigationRef.isReady()) return
  const screen = pendingTab
  pendingTab = null
  navigationRef.navigate('Main', {
    screen: 'Tabs',
    params: { screen }
  })
}
