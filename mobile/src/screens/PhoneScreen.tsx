import { FlatList, Pressable, Text, View } from 'react-native'
import { syncIcon } from '../../../src/shared/syncQueue'
import { pkNative } from '../native'
import { usePhoneSession } from '../usePhoneSession'
import { ui } from '../theme/ui'

export function PhoneScreen() {
  const { state, busy, onSyncAll, addToMix, setMessage } = usePhoneSession()
  return (
    <View style={ui.screen}>
      <Pressable
        style={[ui.button, busy ? ui.buttonDisabled : null]}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Sync all tracks"
        onPress={() => void onSyncAll()}
      >
        <Text style={ui.buttonText}>{busy ? 'Syncing...' : 'Sync all tracks'}</Text>
      </Pressable>
      <FlatList
        style={ui.grow}
        data={state.tracks}
        keyExtractor={(item) => item.trackId}
        ListEmptyComponent={<Text style={ui.label}>No tracks on this phone yet.</Text>}
        renderItem={({ item }) => (
          <View style={ui.track}>
            <Pressable
              style={ui.trackText}
              onPress={() => {
                void pkNative()
                  ?.openFile(item.filePath)
                  .catch((error: unknown) => {
                    setMessage(error instanceof Error ? error.message : 'Could not open the track.')
                  })
              }}
            >
              <View style={ui.row}>
                <View style={[ui.dot, syncIcon(item.syncState) === 'green' ? ui.synced : ui.unsynced]} />
                <View style={ui.trackText}>
                  <Text style={ui.trackTitle}>{item.title}</Text>
                  <Text style={ui.label}>{item.artist}</Text>
                </View>
              </View>
            </Pressable>
            <Pressable onPress={() => void addToMix(item.trackId)}>
              <Text style={ui.link}>Add</Text>
            </Pressable>
          </View>
        )}
      />
    </View>
  )
}
