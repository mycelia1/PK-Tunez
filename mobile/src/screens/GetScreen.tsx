import { FlatList, Pressable, Switch, Text, TextInput, View } from 'react-native'
import { downloadStatusLabel, readDownloadHistory } from '../downloadHistory'
import { pullRefreshControl } from '../PullRefresh'
import { usePhoneSession } from '../usePhoneSession'
import { useUi } from '../theme/ui'
import { useAppTheme } from '../theme/ThemeContext'

export function GetScreen() {
  const { url, setUrl, busy, pullRefreshing, onDownload, onRefreshGet, state, persist } = usePhoneSession()
  const ui = useUi()
  const { colors } = useAppTheme()
  const downloads = readDownloadHistory(state.downloads)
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
      <Text style={ui.trackTitle} accessibilityLabel="Download history">
        Download history
      </Text>
      <FlatList
        style={ui.grow}
        contentContainerStyle={ui.refreshList}
        data={downloads}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        refreshControl={pullRefreshControl(pullRefreshing, () => void onRefreshGet(), 'Refresh Get', colors)}
        ListEmptyComponent={function EmptyHistory() {
          return <Text style={ui.label}>No downloads yet.</Text>
        }}
        renderItem={({ item }) => (
          <View style={ui.track}>
            <View style={ui.trackText}>
              <Text style={ui.trackTitle} numberOfLines={1}>
                {item.url}
              </Text>
              <Text style={ui.label}>
                {downloadStatusLabel(item.status)} · {new Date(item.startedAt).toLocaleString()}
              </Text>
              {item.message ? <Text style={ui.label}>{item.message}</Text> : null}
              {item.titles.length > 0 ? <Text style={ui.label}>{item.titles.join(', ')}</Text> : null}
            </View>
          </View>
        )}
      />
    </View>
  )
}
