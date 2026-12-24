import { useCallback } from 'react'
import { FlatList, Pressable, Text, TextInput, View } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { MixTracks } from '../MixTracks'
import { pullRefreshControl } from '../PullRefresh'
import { usePhoneSession } from '../usePhoneSession'
import { useUi } from '../theme/ui'
import { useAppTheme } from '../theme/ThemeContext'

export function MixScreen() {
  const {
    mixName,
    setMixName,
    mixes,
    openMixId,
    setOpenMixId,
    mixDrag,
    setMixDrag,
    setMessage,
    refreshMixes,
    pullRefreshing,
    onRefreshMix,
    reorderMix,
    removeFromMix,
    createMix,
    deleteMix
  } = usePhoneSession()
  const ui = useUi()
  const { colors } = useAppTheme()

  useFocusEffect(
    useCallback(() => {
      void refreshMixes().catch((error: unknown) => {
        setMessage(error instanceof Error ? error.message : 'Could not load mixes.')
      })
    }, [refreshMixes, setMessage])
  )

  return (
    <View style={ui.screen}>
      <View style={ui.row}>
        <TextInput
          style={[ui.input, ui.grow]}
          value={mixName}
          placeholder="New mix name"
          placeholderTextColor={colors.mutedForeground}
          onChangeText={setMixName}
        />
        <Pressable style={ui.button} accessibilityRole="button" accessibilityLabel="Create" onPress={createMix}>
          <Text style={ui.buttonText}>Create</Text>
        </Pressable>
      </View>
      <FlatList
        style={ui.grow}
        contentContainerStyle={ui.refreshList}
        data={mixes?.mixes ?? []}
        keyExtractor={(item) => item.id}
        scrollEnabled={!mixDrag}
        refreshControl={
          mixDrag ? undefined : pullRefreshControl(pullRefreshing, () => void onRefreshMix(), 'Refresh Mix', colors)
        }
        renderItem={({ item }) => (
          <View>
            <Pressable onPress={() => setOpenMixId(item.id)}>
              <Text style={item.id === openMixId ? ui.trackTitle : ui.label}>{item.name}</Text>
            </Pressable>
            {item.id === openMixId ? (
              <MixTracks
                tracks={item.tracks}
                onDragChange={setMixDrag}
                onCommit={(trackIds) => void reorderMix(item, trackIds)}
                onRemove={(trackId) => void removeFromMix(item, trackId)}
              />
            ) : null}
            {item.id === openMixId ? (
              <Pressable
                onPress={() => {
                  deleteMix(item.id)
                }}
              >
                <Text style={ui.link}>Delete mix</Text>
              </Pressable>
            ) : null}
          </View>
        )}
      />
    </View>
  )
}
