import type { LucideIcon } from 'lucide-react-native'
import { Pressable } from 'react-native'
import {
  createBottomTabNavigator,
  type BottomTabBarButtonProps,
  type BottomTabHeaderProps
} from '@react-navigation/bottom-tabs'
import { DrawerActions } from '@react-navigation/native'
import { Download, Library, ListMusic, Smartphone } from 'lucide-react-native'
import { AppHeader } from './AppHeader'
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

export function MainTabs() {
  return (
    <Tab.Navigator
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
