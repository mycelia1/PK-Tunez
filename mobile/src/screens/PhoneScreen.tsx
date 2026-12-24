import { useState } from 'react'
import { FlatList, Pressable, Text, TextInput, View } from 'react-native'
import { syncIcon } from '../../../src/shared/syncQueue'
import { CoverThumb } from '../CoverThumb'
import { filterPhoneTracks, pickRandomPhoneTrack } from '../phoneTracks'
import { pkNative } from '../native'
import { pullRefreshControl } from '../PullRefresh'
import { RandomGlowButton } from '../RandomGlowButton'
import { usePhoneSession } from '../usePhoneSession'
import { useUi } from '../theme/ui'
import { useAppTheme } from '../theme/ThemeContext'

export function PhoneScreen() {
  const { state, busy, pullRefreshing, onSyncAll, onRefreshPhone, addToMix, setMessage } = usePhoneSession()
  const ui = useUi()
  const { colors } = useAppTheme()
  const [filter, setFilter] = useState('')
  const tracks = filterPhoneTracks(state.tracks, filter)
  const emptyLabel = state.tracks.length === 0 ? 'No tracks on this phone yet.' : 'No tracks match.'

  const openTrack = (filePath: string) => {
    void pkNative()
      ?.openFile(filePath)
      .catch((error: unknown) => {
        setMessage(error instanceof Error ? error.message : 'Could not open the track.')
      })
  }

  const onRandomizer = () => {
    const track = pickRandomPhoneTrack(tracks)
    if (!track) return
    openTrack(track.filePath)
  }

  return (
    <View style={ui.screen}>
      <TextInput
        style={ui.input}
        value={filter}
        placeholder="Search tracks on this phone"
        placeholderTextColor={colors.mutedForeground}
        onChangeText={setFilter}
        accessibilityLabel="Search tracks on this phone"
      />
      <Pressable
        style={[ui.button, busy ? ui.buttonDisabled : null]}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Sync all tracks"
        onPress={() => void onSyncAll()}
      >
        <Text style={ui.buttonText}>{busy ? 'Syncing...' : 'Sync all tracks'}</Text>
      </Pressable>
      <RandomGlowButton label="RANDOMIZER" disabled={tracks.length === 0} onPress={onRandomizer} />
      <FlatList
        style={ui.grow}
        contentContainerStyle={ui.refreshList}
        data={tracks}
        keyExtractor={(item) => item.trackId}
        refreshControl={pullRefreshControl(pullRefreshing, () => void onRefreshPhone(), 'Refresh Phone', colors)}
        ListEmptyComponent={function EmptyTracks() {
          return <Text style={ui.label}>{emptyLabel}</Text>
        }}
        renderItem={({ item }) => (
          <View style={ui.track}>
            <CoverThumb trackId={item.trackId} />
            <Pressable style={ui.trackText} onPress={() => openTrack(item.filePath)}>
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
