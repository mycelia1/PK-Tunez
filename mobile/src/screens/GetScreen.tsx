import { Pressable, Text, TextInput, View } from 'react-native'
import { usePhoneSession } from '../usePhoneSession'
import { ui } from '../theme/ui'
import { colors } from '../theme/tokens'

export function GetScreen() {
  const { url, setUrl, busy, onDownload } = usePhoneSession()
  return (
    <View style={ui.screen}>
      <TextInput
        style={ui.input}
        value={url}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="YouTube or SoundCloud link"
        placeholderTextColor={colors.mutedForeground}
        onChangeText={setUrl}
      />
      <Pressable
        style={[ui.button, busy ? ui.buttonDisabled : null]}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Download"
        onPress={onDownload}
      >
        <Text style={ui.buttonText}>{busy ? 'Working...' : 'Download'}</Text>
      </Pressable>
    </View>
  )
}
