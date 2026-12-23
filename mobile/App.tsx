import { StatusBar, StyleSheet, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { flushPendingTab, navigationRef } from './src/navigation/ref'
import { RootNavigator } from './src/navigation/RootNavigator'
import { CyberBackground } from './src/theme/CyberBackground'
import { ThemeProvider, useAppTheme } from './src/theme/ThemeContext'
import { PhoneSessionProvider } from './src/usePhoneSession'

function ThemedApp() {
  const { colors, statusBar, id } = useAppTheme()
  const navigationTheme = {
    ...(id === 'forsyth' ? DarkTheme : DefaultTheme),
    colors: {
      ...(id === 'forsyth' ? DarkTheme.colors : DefaultTheme.colors),
      primary: colors.teal,
      background: colors.background,
      card: colors.card,
      text: colors.papaya,
      border: colors.border,
      notification: colors.tangerine
    }
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={statusBar} />
      <CyberBackground />
      <NavigationContainer ref={navigationRef} theme={navigationTheme} onReady={flushPendingTab}>
        <RootNavigator />
      </NavigationContainer>
    </View>
  )
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <PhoneSessionProvider>
          <ThemeProvider>
            <ThemedApp />
          </ThemeProvider>
        </PhoneSessionProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 }
})
