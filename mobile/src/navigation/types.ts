import type { NavigatorScreenParams } from '@react-navigation/native'

export type TabParamList = {
  Get: undefined
  Phone: undefined
  Library: undefined
  Mix: undefined
}

export type MainStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList> | undefined
  Pair: undefined
}

export type DrawerParamList = {
  Main: NavigatorScreenParams<MainStackParamList> | undefined
}
