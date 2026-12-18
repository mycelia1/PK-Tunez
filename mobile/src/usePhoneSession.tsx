import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode
} from 'react'
import { Alert, AppState, Linking, PermissionsAndroid, Platform } from 'react-native'
import type { LibraryFolder, LibraryTrack, PhoneMix, PhoneMixLibrary } from '../../src/shared/serverProtocol'
import { linkFromShare } from '../../src/shared/shareLink'
import { mergeRefreshedTracks } from '../../src/shared/phoneLibrary'
import { formatPhoneReport } from '../../src/shared/phoneReport'
import { syncAllTracks, type PhoneTrack } from '../../src/shared/syncQueue'
import {
  createServerMix,
  deleteServerMix,
  downloadToPhone,
  fetchLibrary,
  fetchMixes,
  pairWithServer,
  pullFromServer,
  randomServerTrack,
  saveServerMix,
  sendPhoneReport,
  uploadTrack
} from './engine'
import { refreshPhoneTracks, watchPhoneLibrary } from './libraryFiles'
import { randomScope, trackInScope } from './libraryNav'
import { pkNative } from './native'
import { readPhoneName } from './phoneName'
import { openTab } from './navigation/ref'
import { notifyReadyToPlay } from './readyNotice'
import { homeLanUrls } from '../../src/shared/homeLan'
import {
  endpointsAfterPair,
  LAN_PROBE_MS,
  probeLan,
  resolveRoute,
  type StoredRoute
} from '../../src/shared/phoneRoute'

export interface SavedState {
  autoSync: boolean
  saveDebugReports: boolean
  serverUrl: string
  /** Private Wi-Fi addresses learned from the home server. */
  lan: string[]
  /** Tailscale HTTPS address learned from the home server. */
  remote: string
  token: string
  tracks: PhoneTrack[]
}

const EMPTY: SavedState = {
  autoSync: true,
  saveDebugReports: false,
  serverUrl: '',
  lan: [],
  remote: '',
  token: '',
  tracks: []
}

function canReach(state: SavedState): boolean {
  return Boolean(state.token.trim() && (state.serverUrl.trim() || state.remote.trim() || state.lan.length > 0))
}

const DOWNLOAD_LEAVE_WARNING =
  'Notifications are off. The download can stop when you leave the app.'

async function downloadLeaveWarning(): Promise<string | null> {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 33) return null
  try {
    const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
    if (await PermissionsAndroid.check(permission)) return null
    const result = await PermissionsAndroid.request(permission)
    if (result === PermissionsAndroid.RESULTS.GRANTED) return null
    return DOWNLOAD_LEAVE_WARNING
  } catch {
    return DOWNLOAD_LEAVE_WARNING
  }
}

function parentFolder(path: string): string {
  const parts = path.split('/').filter(Boolean)
  parts.pop()
  return parts.join('/')
}

export interface PhoneSessionValue {
  state: SavedState
  /** Home server address used for album art. Empty until a request resolves a route. */
  homeBase: string
  url: string
  setUrl: (value: string) => void
  code: string
  setCode: (value: string) => void
  query: string
  setQuery: (value: string) => void
  folderPath: string
  searchActive: boolean
  results: LibraryTrack[]
  folders: LibraryFolder[]
  nextCursor: number | null
  pullingId: string
  searching: boolean
  mixes: PhoneMixLibrary | null
  openMixId: string
  setOpenMixId: (id: string) => void
  mixName: string
  setMixName: (value: string) => void
  message: string
  setMessage: (value: string) => void
  mixDrag: boolean
  setMixDrag: (value: boolean) => void
  busy: boolean
  searchMode: MutableRefObject<boolean>
  persist: (next: SavedState) => Promise<void>
  loadPage: (options: { q: string; dir: string; cursor: number; append: boolean }) => Promise<void>
  refreshMixes: () => Promise<PhoneMixLibrary>
  onDownload: () => void
  onSyncAll: () => Promise<void>
  onPair: () => Promise<void>
  onSearch: () => void
  onPull: (track: LibraryTrack) => Promise<void>
  onRandom: () => Promise<void>
  onDownloadFolder: (folder: LibraryFolder) => void
  showParentFolder: () => void
  openFolder: (path: string) => void
  handleLibraryBack: () => boolean
  loadMore: () => void
  addToMix: (trackId: string) => Promise<void>
  removeFromMix: (mix: PhoneMix, trackId: string) => Promise<void>
  reorderMix: (mix: PhoneMix, trackIds: string[]) => Promise<void>
  createMix: () => void
  deleteMix: (id: string) => void
}

const PhoneSessionContext = createContext<PhoneSessionValue | null>(null)

export function PhoneSessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SavedState>(EMPTY)
  const [homeBase, setHomeBase] = useState('')
  const [url, setUrl] = useState('')
  const [code, setCode] = useState('')
  const [query, setQuery] = useState('')
  const [folderPath, setFolderPath] = useState('')
  const [searchActive, setSearchActive] = useState(false)
  const [results, setResults] = useState<LibraryTrack[]>([])
  const [folders, setFolders] = useState<LibraryFolder[]>([])
  const [nextCursor, setNextCursor] = useState<number | null>(null)
  const [pullingId, setPullingId] = useState('')
  const [searching, setSearching] = useState(false)
  const [mixes, setMixes] = useState<PhoneMixLibrary | null>(null)
  const [openMixId, setOpenMixId] = useState('')
  const [mixName, setMixName] = useState('')
  const [message, setMessage] = useState('Paste a link, or share one into PK-Tunez.')
  const [mixDrag, setMixDrag] = useState(false)
  const [busy, setBusy] = useState(false)
  const stateRef = useRef(state)
  const routeRef = useRef<StoredRoute | null>(null)
  const probeGen = useRef(0)
  const probeFlight = useRef<Promise<StoredRoute | null> | null>(null)
  const urlRef = useRef(url)
  const codeRef = useRef(code)
  const queryRef = useRef(query)
  const folderPathRef = useRef(folderPath)
  const nextCursorRef = useRef(nextCursor)
  const mixesRef = useRef(mixes)
  const openMixIdRef = useRef(openMixId)
  const mixNameRef = useRef(mixName)
  const lastShare = useRef('')
  const searchMode = useRef(false)
  const submittedQueryRef = useRef('')
  const refreshing = useRef(false)
  const refreshAgain = useRef(false)
  const syncHold = useRef(false)

  urlRef.current = url
  codeRef.current = code
  queryRef.current = query
  folderPathRef.current = folderPath
  nextCursorRef.current = nextCursor
  mixesRef.current = mixes
  openMixIdRef.current = openMixId
  mixNameRef.current = mixName

  const persist = useCallback(async (next: SavedState) => {
    stateRef.current = next
    setState(next)
    const native = pkNative()
    if (!native) return
    await native.writeText('library.json', JSON.stringify(next))
  }, [])

  const resolveSession = useCallback(
    async (state: SavedState): Promise<{ serverUrl: string; token: string; autoSync: boolean }> => {
      const finish = (base: string) => {
        setHomeBase((current) => (current === base ? current : base))
        return {
          serverUrl: base,
          token: state.token,
          autoSync: state.autoSync
        }
      }
      if (!state.token.trim()) return finish(state.serverUrl.trim())
      if (routeRef.current) {
        const skipped = resolveRoute({
          cached: routeRef.current,
          allowProbe: false,
          winner: null,
          remote: state.remote,
          typed: state.serverUrl
        })
        return finish(skipped.route?.base ?? '')
      }
      if (!probeFlight.current) {
        const gen = probeGen.current
        const flight = (async () => {
          const candidates = homeLanUrls(state.lan.length > 0 ? state.lan : state.serverUrl ? [state.serverUrl] : [])
          const probed = await probeLan({
            urls: candidates,
            token: state.token,
            timeoutMs: LAN_PROBE_MS,
            fetchImpl: (url, init) => fetch(url, init)
          })
          const decided = resolveRoute({
            cached: null,
            allowProbe: true,
            winner: probed.winner,
            remote: probed.remote || state.remote,
            typed: state.serverUrl
          })
          if (probed.winner) {
            const nextLan = probed.lan.length > 0 ? probed.lan : stateRef.current.lan
            const nextRemote = probed.remote || stateRef.current.remote
            const changed =
              nextLan.join('\n') !== stateRef.current.lan.join('\n') || nextRemote !== stateRef.current.remote
            if (changed) await persist({ ...stateRef.current, lan: nextLan, remote: nextRemote })
          }
          if (probeGen.current === gen) routeRef.current = decided.route
          return decided.route
        })()
        probeFlight.current = flight
        void flight.finally(() => {
          if (probeFlight.current === flight) probeFlight.current = null
        })
      }
      const route = await probeFlight.current
      return finish(route?.base ?? '')
    },
    [persist]
  )

  const refreshLibrary = useCallback(async () => {
    if (!pkNative()?.relocateTracks) return
    if (syncHold.current) {
      refreshAgain.current = true
      return
    }
    if (refreshing.current) {
      refreshAgain.current = true
      return
    }
    refreshing.current = true
    try {
      do {
        refreshAgain.current = false
        const before = stateRef.current.tracks
        const refreshed = await refreshPhoneTracks(before)
        const latest = stateRef.current
        const tracks = mergeRefreshedTracks(before, refreshed, latest.tracks)
        const changed =
          tracks.length !== latest.tracks.length ||
          tracks.some(
            (track, index) =>
              track.trackId !== latest.tracks[index]?.trackId || track.filePath !== latest.tracks[index]?.filePath
          )
        if (changed) await persist({ ...stateRef.current, tracks })
      } while (refreshAgain.current)
    } finally {
      refreshing.current = false
    }
  }, [persist])

  const saveDebugReport = useCallback(async (body: string): Promise<string> => {
    const native = pkNative()
    if (!native?.saveTextFile) return 'This phone cannot save the report.'
    const text = formatPhoneReport(Date.now(), body)
    try {
      await native.saveTextFile(`pk-tunez-${Date.now()}.txt`, text)
    } catch (error) {
      return error instanceof Error ? error.message : 'Could not save the report.'
    }
    const current = stateRef.current
    if (!canReach(current)) return 'Saved the report on this phone.'
    try {
      await sendPhoneReport(await resolveSession(current), text)
      return 'Saved the report on this phone and on the home server.'
    } catch {
      return 'Saved the report on this phone. The home server did not receive it.'
    }
  }, [resolveSession])

  const run = useCallback(
    async (target: string, current: SavedState) => {
      setBusy(true)
      setMessage('Downloading...')
      const native = pkNative()
      let held = false
      try {
        const warning = await downloadLeaveWarning()
        if (native?.beginBackgroundWork) {
          try {
            held = await native.beginBackgroundWork()
          } catch {
            held = false
          }
        }
        const serviceWarning = !held && native?.beginBackgroundWork ? DOWNLOAD_LEAVE_WARNING : null
        const note = warning ?? serviceWarning
        if (note) setMessage(`Downloading...\n${note}`)
        const added = await downloadToPhone(target, await resolveSession(current))
        const tracks = [
          ...added,
          ...current.tracks.filter((track) => !added.some((item) => item.trackId === track.trackId))
        ]
        await persist({ ...current, tracks })
        const green = added.filter((track) => track.syncState === 'synced').length
        setMessage(`Saved ${added.length} track(s). ${green} synced to the home server.`)
        openTab('Phone')
        await notifyReadyToPlay(added.length, added.length === 1 ? added[0]?.title : '')
      } catch (error) {
        const text = error instanceof Error ? error.message : 'Download failed.'
        if (!stateRef.current.saveDebugReports) {
          setMessage(text)
          return
        }
        const note = await saveDebugReport(text)
        setMessage(`${text}\n${note}`)
      } finally {
        if (held && native?.endBackgroundWork) {
          try {
            await native.endBackgroundWork()
          } catch {
            // The service is already stopped.
          }
        }
        setBusy(false)
      }
    },
    [persist, resolveSession, saveDebugReport]
  )

  const onSyncAll = async () => {
    const current = stateRef.current
    if (!canReach(current)) {
      setMessage('Pair this phone with the home server first.')
      return
    }
    const pending = current.tracks.filter((track) => track.syncState !== 'synced')
    if (pending.length === 0) {
      setMessage('Every track is already on the home server.')
      return
    }
    setBusy(true)
    syncHold.current = true
    let index = 0
    try {
      const result = await syncAllTracks(
        current.tracks,
        async (track) => {
          index += 1
          setMessage(`Syncing ${index} of ${pending.length}: ${track.title}`)
          await uploadTrack(track, await resolveSession(stateRef.current))
        },
        async (tracks) => {
          await persist({ ...stateRef.current, tracks })
        }
      )
      setMessage(
        result.failed > 0
          ? `Synced ${result.synced} track(s). ${result.failed} failed.`
          : `Synced ${result.synced} track(s) to the home server.`
      )
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Sync failed.')
    } finally {
      syncHold.current = false
      setBusy(false)
      void refreshLibrary()
    }
  }

  const reorderMix = async (mix: PhoneMix, trackIds: string[]) => {
    try {
      const saved = await saveServerMix(await resolveSession(stateRef.current), mix.id, trackIds)
      setMixes((current) =>
        current
          ? { ...current, mixes: current.mixes.map((item) => (item.id === saved.id ? saved : item)) }
          : current
      )
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save the mix order.')
      void refreshMixes()
    }
  }

  const loadPage = useCallback(async (options: { q: string; dir: string; cursor: number; append: boolean }) => {
    setSearching(true)
    setMessage(options.q ? 'Searching...' : 'Loading the home library...')
    try {
      const page = await fetchLibrary(await resolveSession(stateRef.current), {
        q: options.q,
        dir: options.dir,
        cursor: options.cursor,
        limit: 20
      })
      setFolders(page.folders ?? [])
      setNextCursor(page.nextCursor)
      setResults((current) => (options.append ? [...current, ...page.tracks] : page.tracks))
      if (!options.q) setMessage('Home library')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Search failed.')
    } finally {
      setSearching(false)
    }
  }, [resolveSession])

  useEffect(() => {
    const take = async (raw: string | null | undefined) => {
      const link = linkFromShare(raw)
      if (!link || link === lastShare.current) return
      lastShare.current = link
      setUrl(link)
      await run(link, stateRef.current)
    }
    const boot = async () => {
      const native = pkNative()
      if (native) {
        const raw = await native.readText('library.json')
        if (raw) {
          try {
            const saved = { ...EMPTY, ...(JSON.parse(raw) as Partial<SavedState>) }
            if (!Array.isArray(saved.lan)) saved.lan = []
            if (typeof saved.remote !== 'string') saved.remote = ''
            stateRef.current = saved
            setState(saved)
          } catch {
            // Keep the empty library when the file is damaged.
          }
        }
        await refreshLibrary()
        await take(await native.consumeShare())
      }
      await take(await Linking.getInitialURL())
    }
    void boot()
    const linkSub = Linking.addEventListener('url', (event) => {
      void take(event.url)
    })
    const appSub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return
      probeGen.current += 1
      routeRef.current = null
      probeFlight.current = null
      void refreshLibrary()
      void pkNative()?.consumeShare().then((raw) => take(raw))
    })
    const librarySub = watchPhoneLibrary(() => {
      void refreshLibrary()
    })
    return () => {
      linkSub.remove()
      appSub.remove()
      librarySub()
    }
  }, [refreshLibrary, run])

  const refreshMixes = useCallback(async () => {
    const library = await fetchMixes(await resolveSession(stateRef.current))
    setMixes(library)
    setOpenMixId((current) => current || library.activeMixId)
    return library
  }, [resolveSession])

  const onDownload = () => {
    void run(urlRef.current, stateRef.current)
  }

  const onPair = async () => {
    setBusy(true)
    try {
      const phoneName = await readPhoneName()
      const paired = await pairWithServer(stateRef.current.serverUrl, codeRef.current.trim(), phoneName)
      const endpoints = endpointsAfterPair(stateRef.current.serverUrl, paired)
      probeGen.current += 1
      routeRef.current = null
      probeFlight.current = null
      await persist({ ...stateRef.current, token: paired.token, lan: endpoints.lan, remote: endpoints.remote })
      setMessage('This phone is paired.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Pairing failed.')
    } finally {
      setBusy(false)
    }
  }

  const onSearch = () => {
    const submitted = queryRef.current.trim()
    searchMode.current = true
    submittedQueryRef.current = submitted
    setSearchActive(true)
    setFolderPath('')
    void loadPage({ q: submitted, dir: '', cursor: 0, append: false })
  }

  const onPull = async (track: LibraryTrack) => {
    setPullingId(track.trackId)
    setMessage(`Saving ${track.title}...`)
    try {
      const saved = await pullFromServer(track, await resolveSession(stateRef.current))
      const tracks = [saved, ...stateRef.current.tracks.filter((item) => item.trackId !== saved.trackId)]
      await persist({ ...stateRef.current, tracks })
      setMessage(`Saved ${saved.title} from the home server.`)
      openTab('Phone')
      await notifyReadyToPlay(1, saved.title)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save the track.')
    } finally {
      setPullingId('')
    }
  }

  const onRandom = async () => {
    setSearching(true)
    setMessage('Choosing a song...')
    try {
      const scope = randomScope({
        folderPath: folderPathRef.current,
        searchActive: searchMode.current,
        submittedQuery: submittedQueryRef.current
      })
      const track = await randomServerTrack(await resolveSession(stateRef.current), scope)
      if (!trackInScope(track, scope)) {
        throw new Error(
          scope.dir
            ? 'The home server did not use this folder. Restart the updated home server.'
            : 'The home server did not use this search. Restart the updated home server.'
        )
      }
      setSearching(false)
      await onPull(track)
    } catch (error) {
      setSearching(false)
      setMessage(error instanceof Error ? error.message : 'Could not choose a song.')
    }
  }

  const onDownloadFolder = (folder: LibraryFolder) => {
    Alert.alert(
      'Download folder',
      `Save all ${folder.trackCount} tracks in ${folder.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Download',
          onPress: () => {
            void (async () => {
              setBusy(true)
              try {
                const tracks: LibraryTrack[] = []
                let cursor = 0
                for (;;) {
                  const page = await fetchLibrary(await resolveSession(stateRef.current), {
                    dir: folder.path,
                    deep: true,
                    cursor,
                    limit: 100
                  })
                  tracks.push(...page.tracks)
                  if (page.nextCursor === null) break
                  cursor = page.nextCursor
                }
                let savedCount = 0
                for (const track of tracks) {
                  savedCount += 1
                  setMessage(`Saving ${savedCount} of ${tracks.length}...`)
                  const saved = await pullFromServer(track, await resolveSession(stateRef.current))
                  stateRef.current = {
                    ...stateRef.current,
                    tracks: [
                      saved,
                      ...stateRef.current.tracks.filter((item) => item.trackId !== saved.trackId)
                    ]
                  }
                }
                await persist(stateRef.current)
                setMessage(`Saved ${savedCount} tracks from ${folder.name}.`)
                openTab('Phone')
                await notifyReadyToPlay(savedCount, savedCount === 1 ? tracks[0]?.title : '')
              } catch (error) {
                setMessage(error instanceof Error ? error.message : 'Could not save the folder.')
              } finally {
                setBusy(false)
              }
            })()
          }
        }
      ]
    )
  }

  const addToMix = async (trackId: string) => {
    const openMix = mixesRef.current?.mixes.find((mix) => mix.id === openMixIdRef.current) ?? null
    if (!openMix) {
      setMessage('Open a mix first.')
      openTab('Mix')
      return
    }
    if (openMix.tracks.some((track) => track.trackId === trackId)) {
      setMessage('That track is already in the mix.')
      return
    }
    try {
      const saved = await saveServerMix(await resolveSession(stateRef.current), openMix.id, [
        ...openMix.tracks.map((track) => track.trackId),
        trackId
      ])
      setMixes((current) =>
        current
          ? { ...current, mixes: current.mixes.map((mix) => (mix.id === saved.id ? saved : mix)) }
          : current
      )
      setMessage(`Added to ${saved.name}.`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not update the mix.')
    }
  }

  const removeFromMix = async (mix: PhoneMix, trackId: string) => {
    const saved = await saveServerMix(
      await resolveSession(stateRef.current),
      mix.id,
      mix.tracks.filter((track) => track.trackId !== trackId).map((track) => track.trackId)
    )
    setMixes((current) =>
      current
        ? { ...current, mixes: current.mixes.map((item) => (item.id === saved.id ? saved : item)) }
        : current
    )
  }

  const createMix = () => {
    void resolveSession(stateRef.current)
      .then((session) => createServerMix(session, mixNameRef.current || 'My Mix'))
      .then((library: PhoneMixLibrary) => {
        setMixes(library)
        setOpenMixId(library.activeMixId)
        setMixName('')
      })
      .catch((error: unknown) => {
        setMessage(error instanceof Error ? error.message : 'Could not create the mix.')
      })
  }

  const deleteMix = (id: string) => {
    void resolveSession(stateRef.current)
      .then((session) => deleteServerMix(session, id))
      .then(setMixes)
    setOpenMixId('')
  }

  const showParentFolder = () => {
    setFolderPath(parentFolder(folderPathRef.current))
  }

  const openFolder = (path: string) => {
    searchMode.current = false
    submittedQueryRef.current = ''
    setSearchActive(false)
    setQuery('')
    setFolderPath(path)
  }

  const handleLibraryBack = useCallback((): boolean => {
    if (folderPathRef.current.trim()) {
      setFolderPath(parentFolder(folderPathRef.current))
      return true
    }
    if (!searchMode.current) return false
    searchMode.current = false
    submittedQueryRef.current = ''
    setSearchActive(false)
    setQuery('')
    setFolderPath('')
    void loadPage({ q: '', dir: '', cursor: 0, append: false })
    return true
  }, [loadPage])

  const loadMore = () => {
    const cursor = nextCursorRef.current
    if (cursor === null) return
    void loadPage({
      q: searchMode.current ? submittedQueryRef.current : '',
      dir: folderPathRef.current,
      cursor,
      append: true
    })
  }

  const value: PhoneSessionValue = {
    state,
    homeBase,
    url,
    setUrl,
    code,
    setCode,
    query,
    setQuery,
    folderPath,
    searchActive,
    results,
    folders,
    nextCursor,
    pullingId,
    searching,
    mixes,
    openMixId,
    setOpenMixId,
    mixName,
    setMixName,
    message,
    setMessage,
    mixDrag,
    setMixDrag,
    busy,
    searchMode,
    persist,
    loadPage,
    refreshMixes,
    onDownload,
    onSyncAll,
    onPair,
    onSearch,
    onPull,
    onRandom,
    onDownloadFolder,
    showParentFolder,
    openFolder,
    handleLibraryBack,
    loadMore,
    addToMix,
    removeFromMix,
    reorderMix,
    createMix,
    deleteMix
  }

  return <PhoneSessionContext.Provider value={value}>{children}</PhoneSessionContext.Provider>
}

export function usePhoneSession() {
  const value = useContext(PhoneSessionContext)
  if (!value) throw new Error('usePhoneSession must be used inside PhoneSessionProvider.')
  return value
}
