import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { LucideIcon } from 'lucide-react-native'
import { Pressable, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming
} from 'react-native-reanimated'
import { SafeAreaProviderCompat } from '@react-navigation/elements'
import {
  createNavigatorFactory,
  DrawerActions,
  TabRouter,
  useNavigationBuilder
} from '@react-navigation/native'
import {
  BottomTabBar,
  createBottomTabNavigator,
  type BottomTabBarButtonProps,
  type BottomTabBarProps,
  type BottomTabNavigatorProps
} from '@react-navigation/bottom-tabs'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Download, Library, ListMusic, Smartphone } from 'lucide-react-native'
import { usePhoneSession } from '../usePhoneSession'
import { AppHeader } from './AppHeader'
import {
  isTabName,
  pagerOffset,
  settlePager,
  TAB_ORDER,
  TAB_SWIPE_EDGE_PX,
  type TabName
} from './tabSwipe'
import { GetScreen } from '../screens/GetScreen'
import { LibraryScreen } from '../screens/LibraryScreen'
import { MixScreen } from '../screens/MixScreen'
import { PhoneScreen } from '../screens/PhoneScreen'
import { useAppTheme } from '../theme/ThemeContext'

const SNAP_MS = 220
const PAGE_COUNT = TAB_ORDER.length

function TabButton({ href: _href, ...props }: BottomTabBarButtonProps) {
  return <Pressable {...props} accessibilityRole="tab" />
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

function TabStrip({
  state,
  descriptors,
  navigation
}: {
  state: BottomTabBarProps['state']
  descriptors: BottomTabBarProps['descriptors']
  navigation: BottomTabBarProps['navigation']
}) {
  const insets = useSafeAreaInsets()
  const window = useWindowDimensions()
  const { mixDrag } = usePhoneSession()
  const [pageWidth, setPageWidth] = useState(window.width)
  const offset = useSharedValue(0)
  const startOffset = useSharedValue(0)
  const widthSv = useSharedValue(window.width)
  const gestureId = useRef(0)
  const swipeTarget = useRef<number | null>(null)
  const shownIndex = useRef(state.index)
  const indexRef = useRef(state.index)
  const widthRef = useRef(pageWidth)
  const routesRef = useRef(state.routes)
  indexRef.current = state.index
  widthRef.current = pageWidth
  routesRef.current = state.routes

  useEffect(() => {
    widthSv.value = pageWidth
  }, [pageWidth, widthSv])

  useEffect(() => {
    if (pageWidth <= 0) return
    const indexChanged = shownIndex.current !== state.index
    shownIndex.current = state.index
    if (!indexChanged) {
      offset.value = pagerOffset(state.index, pageWidth)
      return
    }
    if (swipeTarget.current === state.index) {
      swipeTarget.current = null
      offset.value = pagerOffset(state.index, pageWidth)
      return
    }
    gestureId.current += 1
    cancelAnimation(offset)
    offset.value = withTiming(pagerOffset(state.index, pageWidth), { duration: SNAP_MS })
  }, [offset, pageWidth, state.index])

  const finishSwipe = useCallback(
    (id: number, name: TabName | null) => {
      if (id !== gestureId.current || !name) return
      swipeTarget.current = TAB_ORDER.indexOf(name)
      navigation.navigate(name as never)
    },
    [navigation]
  )

  const releaseRef = useRef<(translationX: number, absoluteX: number, velocityX: number) => void>(() => {})
  releaseRef.current = (translationX, absoluteX, velocityX) => {
    const route = routesRef.current[indexRef.current]
    if (!route || !isTabName(route.name)) return
    const settled = settlePager(route.name, translationX, absoluteX - translationX, velocityX, widthRef.current)
    const id = ++gestureId.current
    const moved = settled.name !== route.name
    offset.value = withTiming(settled.offset, { duration: SNAP_MS }, (finished) => {
      if (!finished) return
      runOnJS(finishSwipe)(id, moved ? settled.name : null)
    })
  }

  const callRelease = useCallback((translationX: number, absoluteX: number, velocityX: number) => {
    releaseRef.current(translationX, absoluteX, velocityX)
  }, [])

  const armDrag = useCallback(() => {
    gestureId.current += 1
  }, [])

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!mixDrag)
        .activeOffsetX([-36, 36])
        .failOffsetY([-18, 18])
        .onTouchesDown((event, gestureState) => {
          const touch = event.allTouches[0]
          if (touch && touch.absoluteX < TAB_SWIPE_EDGE_PX) gestureState.fail()
        })
        .onStart(() => {
          cancelAnimation(offset)
          startOffset.value = offset.value
          runOnJS(armDrag)()
        })
        .onUpdate((event) => {
          const width = widthSv.value
          const min = width <= 0 ? 0 : -(PAGE_COUNT - 1) * width
          const raw = startOffset.value + event.translationX
          offset.value = Math.min(0, Math.max(min, raw))
        })
        .onEnd((event) => {
          runOnJS(callRelease)(event.translationX, event.absoluteX, event.velocityX)
        }),
    [armDrag, callRelease, mixDrag, offset, startOffset, widthSv]
  )

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.value }]
  }))

  function onLayout(event: LayoutChangeEvent) {
    const next = event.nativeEvent.layout.width
    if (next < 1 || Math.abs(next - pageWidth) < 0.5) return
    widthSv.value = next
    setPageWidth(next)
  }

  return (
    <SafeAreaProviderCompat style={styles.column}>
      <View style={styles.column}>
        <AppHeader onMenu={() => navigation.dispatch(DrawerActions.openDrawer())} />
        <GestureDetector gesture={gesture}>
          <Animated.View style={styles.viewport} onLayout={onLayout}>
            <Animated.View style={[styles.row, { width: pageWidth * PAGE_COUNT }, rowStyle]}>
              {TAB_ORDER.map((name, index) => {
                const route = state.routes.find((item) => item.name === name)
                if (!route) return null
                const descriptor = descriptors[route.key]
                if (!descriptor) return null
                const active = index === state.index
                return (
                  <View
                    key={route.key}
                    style={{ width: pageWidth }}
                    pointerEvents={active ? 'auto' : 'none'}
                    accessibilityElementsHidden={!active}
                    importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
                  >
                    {descriptor.render()}
                  </View>
                )
              })}
            </Animated.View>
          </Animated.View>
        </GestureDetector>
        <BottomTabBar state={state} descriptors={descriptors} navigation={navigation} insets={insets} />
      </View>
    </SafeAreaProviderCompat>
  )
}

function PagerNavigator({
  id,
  initialRouteName,
  backBehavior = 'none',
  UNSTABLE_routeNamesChangeBehavior,
  children,
  layout,
  screenListeners,
  screenOptions,
  screenLayout,
  UNSTABLE_router
}: BottomTabNavigatorProps) {
  const { state, descriptors, navigation, render } = useNavigationBuilder(TabRouter, {
    id,
    initialRouteName,
    backBehavior,
    UNSTABLE_routeNamesChangeBehavior,
    children,
    layout,
    screenListeners,
    screenOptions,
    screenLayout,
    UNSTABLE_router
  })
  return render(
    <TabStrip
      state={state as unknown as BottomTabBarProps['state']}
      descriptors={descriptors as unknown as BottomTabBarProps['descriptors']}
      navigation={navigation as unknown as BottomTabBarProps['navigation']}
    />
  )
}

const Tab = createNavigatorFactory(PagerNavigator)() as ReturnType<typeof createBottomTabNavigator>

export function MainTabs() {
  const { colors, fonts } = useAppTheme()
  return (
    <Tab.Navigator
      backBehavior="none"
      screenOptions={{
        headerShown: false,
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
        options={{
          tabBarAccessibilityLabel: 'Get',
          tabBarIcon: GetIcon
        }}
      />
      <Tab.Screen
        name="Phone"
        component={PhoneScreen}
        options={{
          tabBarAccessibilityLabel: 'Phone',
          tabBarIcon: PhoneIcon
        }}
      />
      <Tab.Screen
        name="Library"
        component={LibraryScreen}
        options={{
          tabBarAccessibilityLabel: 'Library',
          tabBarIcon: LibraryIcon
        }}
      />
      <Tab.Screen
        name="Mix"
        component={MixScreen}
        options={{
          tabBarAccessibilityLabel: 'Mix',
          tabBarIcon: MixIcon
        }}
      />
    </Tab.Navigator>
  )
}

const styles = StyleSheet.create({
  column: { flex: 1 },
  viewport: { flex: 1, overflow: 'hidden' },
  row: { flex: 1, flexDirection: 'row' }
})
