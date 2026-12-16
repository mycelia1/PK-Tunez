import { useCallback, useMemo, type ReactElement, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react-native'
import { Pressable, StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { runOnJS } from 'react-native-reanimated'
import {
  createBottomTabNavigator,
  type BottomTabBarButtonProps,
  type BottomTabHeaderProps,
  type BottomTabNavigationProp
} from '@react-navigation/bottom-tabs'
import { DrawerActions, useNavigation } from '@react-navigation/native'
import { Download, Library, ListMusic, Smartphone } from 'lucide-react-native'
import { usePhoneSession } from '../usePhoneSession'
import { AppHeader } from './AppHeader'
import { nextTab, TAB_SWIPE_EDGE_PX, type TabName } from './tabSwipe'
import type { TabParamList } from './types'
import { GetScreen } from '../screens/GetScreen'
import { LibraryScreen } from '../screens/LibraryScreen'
import { MixScreen } from '../screens/MixScreen'
import { PhoneScreen } from '../screens/PhoneScreen'
import { colors, fonts } from '../theme/tokens'

const Tab = createBottomTabNavigator<TabParamList>()

function TabButton({ href: _href, ...props }: BottomTabBarButtonProps) {
  return <Pressable {...props} accessibilityRole="tab" />
}

function TabsHeader({ navigation }: BottomTabHeaderProps) {
  return <AppHeader onMenu={() => navigation.dispatch(DrawerActions.openDrawer())} />
}

function tabIcon(Icon: LucideIcon) {
  return function TabIcon({ color, size }: { color: string; size: number }) {
    return <Icon color={color} size={size} />
  }
}

const GetIcon = tabIcon(Download)
const PhoneIcon = tabIcon(Smartphone)
const LibraryIcon = tabIcon(Library)
const MixIcon = tabIcon(ListMusic)

function TabSwipe({ name, children }: { name: TabName; children: ReactNode }) {
  const navigation = useNavigation<BottomTabNavigationProp<TabParamList>>()
  const { mixDrag } = usePhoneSession()
  const finish = useCallback(
    (translationX: number, absoluteX: number, velocityX: number) => {
      const next = nextTab(name, translationX, absoluteX - translationX, velocityX)
      if (next) navigation.navigate(next)
    },
    [name, navigation]
  )
  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!mixDrag)
        .activeOffsetX([-36, 36])
        .failOffsetY([-18, 18])
        .onTouchesDown((event, state) => {
          const touch = event.allTouches[0]
          if (touch && touch.absoluteX < TAB_SWIPE_EDGE_PX) state.fail()
        })
        .onEnd((event) => {
          runOnJS(finish)(event.translationX, event.absoluteX, event.velocityX)
        }),
    [finish, mixDrag]
  )
  return (
    <GestureDetector gesture={gesture}>
      <View style={styles.swipe}>{children}</View>
    </GestureDetector>
  )
}

function swipeLayout({ route, children }: { route: { name: TabName }; children: ReactElement }) {
  return <TabSwipe name={route.name}>{children}</TabSwipe>
}

export function MainTabs() {
  return (
    <Tab.Navigator
      backBehavior="none"
      screenOptions={{
        header: TabsHeader,
        sceneStyle: { backgroundColor: 'transparent' },
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          borderTopWidth: 1
        },
        tabBarActiveTintColor: colors.teal,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarLabelStyle: {
          fontFamily: fonts.bodySemi,
          fontSize: 11,
          letterSpacing: 0.6
        },
        tabBarButton: TabButton
      }}
    >
      <Tab.Screen
        name="Get"
        component={GetScreen}
        layout={swipeLayout}
        options={{
          tabBarAccessibilityLabel: 'Get',
          tabBarIcon: GetIcon
        }}
      />
      <Tab.Screen
        name="Phone"
        component={PhoneScreen}
        layout={swipeLayout}
        options={{
          tabBarAccessibilityLabel: 'Phone',
          tabBarIcon: PhoneIcon
        }}
      />
      <Tab.Screen
        name="Library"
        component={LibraryScreen}
        layout={swipeLayout}
        options={{
          tabBarAccessibilityLabel: 'Library',
          tabBarIcon: LibraryIcon
        }}
      />
      <Tab.Screen
        name="Mix"
        component={MixScreen}
        layout={swipeLayout}
        options={{
          tabBarAccessibilityLabel: 'Mix',
          tabBarIcon: MixIcon
        }}
      />
    </Tab.Navigator>
  )
}

const styles = StyleSheet.create({
  swipe: { flex: 1 }
})
