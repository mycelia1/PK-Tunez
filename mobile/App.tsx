import { StatusBar, StyleSheet, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { DarkTheme, NavigationContainer } from '@react-navigation/native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { flushPendingTab, navigationRef } from './src/navigation/ref'
import { RootNavigator } from './src/navigation/RootNavigator'
import { CyberBackground } from './src/theme/CyberBackground'
import { colors } from './src/theme/tokens'
import { PhoneSessionProvider } from './src/usePhoneSession'

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.teal,
    background: colors.background,
    card: colors.card,
    text: colors.papaya,
    border: colors.border,
    notification: colors.tangerine
  }
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <PhoneSessionProvider>
          <StatusBar barStyle="light-content" />
          <View style={styles.root}>
            <CyberBackground />
            <NavigationContainer ref={navigationRef} theme={theme} onReady={flushPendingTab}>
              <RootNavigator />
            </NavigationContainer>
          </View>
        </PhoneSessionProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.background, flex: 1 }
})
