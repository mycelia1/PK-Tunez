import { Pressable, ScrollView, Text, TextInput } from 'react-native'
import { pullRefreshControl } from '../PullRefresh'
import { usePhoneSession } from '../usePhoneSession'
import { ui } from '../theme/ui'
import { colors } from '../theme/tokens'

export function GetScreen() {
  const { url, setUrl, busy, pullRefreshing, onDownload, onRefreshGet } = usePhoneSession()
  return (
    <ScrollView
      style={ui.screen}
      contentContainerStyle={ui.refreshList}
      keyboardShouldPersistTaps="handled"
      refreshControl={pullRefreshControl(pullRefreshing, () => void onRefreshGet(), 'Refresh Get')}
    >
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
    </ScrollView>
  )
}
