import { Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native'
import { pullRefreshControl } from '../PullRefresh'
import { usePhoneSession } from '../usePhoneSession'
import { ui } from '../theme/ui'
import { colors } from '../theme/tokens'

export function GetScreen() {
  const { url, setUrl, busy, pullRefreshing, onDownload, onRefreshGet, state, persist } = usePhoneSession()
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
      <View style={ui.row}>
        <Text style={ui.trackTitle}>Auto-sync</Text>
        <Switch
          accessibilityLabel="Auto-sync"
          value={state.autoSync}
          trackColor={{ false: colors.muted, true: colors.teal }}
          thumbColor={colors.papaya}
          onValueChange={(autoSync) => {
            persist({ ...state, autoSync }).catch(() => undefined)
          }}
        />
      </View>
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
