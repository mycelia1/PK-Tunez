import { useCallback } from 'react'
import { ActivityIndicator, BackHandler, FlatList, Pressable, Text, TextInput, View } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { CoverThumb } from '../CoverThumb'
import { pullRefreshControl } from '../PullRefresh'
import { RandomGlowButton } from '../RandomGlowButton'
import { randomDownloadLabel } from '../libraryNav'
import { usePhoneSession } from '../usePhoneSession'
import { useUi } from '../theme/ui'
import { useAppTheme } from '../theme/ThemeContext'

export function LibraryScreen() {
  const {
    query,
    setQuery,
    folderPath,
    searchActive,
    results,
    folders,
    nextCursor,
    pullingId,
    searching,
    busy,
    pullRefreshing,
    searchMode,
    loadPage,
    loadMore,
    onSearch,
    onRandom,
    onPull,
    onDownloadFolder,
    showParentFolder,
    openFolder,
    handleLibraryBack,
    addToMix,
    onRefreshLibrary
  } = usePhoneSession()
  const ui = useUi()
  const { colors } = useAppTheme()

  useFocusEffect(
    useCallback(() => {
      if (searchMode.current && !folderPath) return
      void loadPage({ q: '', dir: folderPath, cursor: 0, append: false })
    }, [folderPath, loadPage, searchMode])
  )

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', handleLibraryBack)
      return () => subscription.remove()
    }, [handleLibraryBack])
  )

  const randomLabel = randomDownloadLabel({ folderPath, searchActive })

  return (
    <View style={ui.screen}>
      <TextInput
        style={ui.input}
        value={query}
        placeholder="Search the home server"
        placeholderTextColor={colors.mutedForeground}
        onChangeText={setQuery}
      />
      <Pressable
        style={[ui.button, searching || busy ? ui.buttonDisabled : null]}
        disabled={searching || busy}
        accessibilityRole="button"
        accessibilityLabel="Search"
        onPress={onSearch}
      >
        <Text style={ui.buttonText}>{searching ? 'Searching...' : 'Search'}</Text>
      </Pressable>
      <RandomGlowButton
        label={randomLabel}
        disabled={searching || busy || !!pullingId}
        onPress={() => void onRandom()}
      />
      {folderPath ? (
        <Pressable onPress={showParentFolder}>
          <Text style={ui.link}>Back · {folderPath}</Text>
        </Pressable>
      ) : null}
      <FlatList
        style={ui.grow}
        contentContainerStyle={ui.refreshList}
        data={results}
        keyExtractor={(item) => item.trackId}
        refreshControl={pullRefreshControl(pullRefreshing, () => void onRefreshLibrary(), 'Refresh Library', colors)}
        ListHeaderComponent={function FolderHeader() {
          return (
            <View>
              {folders.map((folder) => (
                <View key={folder.path} style={ui.track}>
                  <Pressable style={ui.trackText} onPress={() => openFolder(folder.path)}>
                    <Text style={ui.trackTitle}>{folder.name}</Text>
                    <Text style={ui.label}>{folder.trackCount} tracks</Text>
                  </Pressable>
                  <Pressable onPress={() => onDownloadFolder(folder)}>
                    <Text style={ui.link}>Download</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          )
        }}
        renderItem={({ item }) => (
          <View style={ui.track}>
            <CoverThumb trackId={item.trackId} />
            <Pressable style={ui.trackText} onPress={() => void onPull(item)}>
              <View style={ui.row}>
                {pullingId === item.trackId ? <ActivityIndicator color={colors.teal} /> : null}
                <View style={ui.trackText}>
                  <Text style={ui.trackTitle}>{item.title}</Text>
                  <Text style={ui.label}>
                    {item.artist}
                    {item.folder ? ` · ${item.folder}` : ''}
                    {item.ts ? ` · ${new Date(item.ts).toLocaleString()}` : ''}
                  </Text>
                </View>
              </View>
            </Pressable>
            <Pressable onPress={() => void addToMix(item.trackId)}>
              <Text style={ui.link}>Add</Text>
            </Pressable>
          </View>
        )}
        ListFooterComponent={
          nextCursor !== null
            ? function LoadMore() {
                return (
                  <Pressable style={ui.button} onPress={loadMore}>
                    <Text style={ui.buttonText}>Load more</Text>
                  </Pressable>
                )
              }
            : undefined
        }
      />
    </View>
  )
}
