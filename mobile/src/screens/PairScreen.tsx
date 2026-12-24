import { Pressable, Text, TextInput, View } from 'react-native'
import { usePhoneSession } from '../usePhoneSession'
import { useUi } from '../theme/ui'
import { useAppTheme } from '../theme/ThemeContext'

export function PairScreen() {
  const { state, persist, code, setCode, busy, onPair } = usePhoneSession()
  const ui = useUi()
  const { colors } = useAppTheme()
  return (
    <View style={ui.screen}>
      <Text style={ui.label}>Home server address from the PSI menu.</Text>
      <TextInput
        style={ui.input}
        value={state.serverUrl}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="http://192.168.1.20:47321"
        placeholderTextColor={colors.mutedForeground}
        onChangeText={(serverUrl) => void persist({ ...state, serverUrl })}
      />
      <TextInput
        style={ui.input}
        value={code}
        autoCapitalize="characters"
        autoCorrect={false}
        placeholder="Pairing code"
        placeholderTextColor={colors.mutedForeground}
        onChangeText={setCode}
      />
      <Pressable
        style={[ui.button, busy ? ui.buttonDisabled : null]}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Pair with server"
        onPress={() => void onPair()}
      >
        <Text style={ui.buttonText}>{state.token ? 'Paired. Pair again' : 'Pair'}</Text>
      </Pressable>
    </View>
  )
}
