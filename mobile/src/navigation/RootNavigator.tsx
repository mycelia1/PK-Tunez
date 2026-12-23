import { createDrawerNavigator } from '@react-navigation/drawer'
import { createNativeStackNavigator, type NativeStackHeaderProps } from '@react-navigation/native-stack'
import { AppHeader } from './AppHeader'
import { MainTabs } from './MainTabs'
import { MenuDrawer } from './MenuDrawer'
import type { DrawerParamList, MainStackParamList } from './types'
import { PairScreen } from '../screens/PairScreen'
import { useAppTheme } from '../theme/ThemeContext'

const Drawer = createDrawerNavigator<DrawerParamList>()
const Stack = createNativeStackNavigator<MainStackParamList>()

function PairHeader({ navigation }: NativeStackHeaderProps) {
  return <AppHeader onBack={() => navigation.goBack()} />
}

function MainStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: 'transparent' }
      }}
    >
      <Stack.Screen name="Tabs" component={MainTabs} />
      <Stack.Screen
        name="Pair"
        component={PairScreen}
        options={{
          headerShown: true,
          header: PairHeader
        }}
      />
    </Stack.Navigator>
  )
}

export function RootNavigator() {
  const { colors } = useAppTheme()
  return (
    <Drawer.Navigator
      drawerContent={MenuDrawer}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        swipeEnabled: true,
        overlayColor: colors.overlay,
        drawerStyle: {
          backgroundColor: colors.card,
          borderRightColor: colors.border,
          borderRightWidth: 1,
          width: '82%'
        }
      }}
    >
      <Drawer.Screen name="Main" component={MainStack} />
    </Drawer.Navigator>
  )
}
