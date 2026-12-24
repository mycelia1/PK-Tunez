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
import type { LibraryFolder, LibraryTrack, PhoneMix, PhoneMixLibrary, ServerJobView } from '../../src/shared/serverProtocol'
import { linkFromShare } from '../../src/shared/shareLink'
import { mergeRefreshedTracks } from '../../src/shared/phoneLibrary'
import { formatPhoneReport } from '../../src/shared/phoneReport'
import { readEndpointFields } from '../../src/shared/phoneRoute'
import { DEFAULT_UI_THEME, normalizeTheme, type UiTheme } from '../../src/shared/uiTheme'
import { requeueAfterReconnect, syncAllTracks, syncQueuedTracks, type PhoneTrack } from '../../src/shared/syncQueue'
import {
  attachJobId,
  ensureJobDownload,
  finishDownload,
  readDownloadHistory,
  startDownload,
  type DownloadHistoryEntry
} from './downloadHistory'
import {
  createServerMix,
  deleteServerMix,
  downloadToPhone,
  fetchHealth,
  fetchJob,
  fetchLibrary,
  fetchMixes,
  listJobs,
  pairWithServer,
  pullFromServer,
  pullJobTracks,
  randomServerTrack,
  saveServerMix,
  sendPhoneReport,
  uploadTrack,
  waitForJob
} from './engine'
import { clearCoverArtCache } from './coverArt'
import {
  joinRefreshMessage,
  missingJobTracks,
  pickResumeJob,
  versionMismatchMessage
} from './pullRefresh'
import packageJson from '../package.json'
import { refreshPhoneTracks, watchPhoneLibrary } from './libraryFiles'
import { randomScope, trackInScope } from './libraryNav'
import { pkNative } from './native'
import { readPhoneName } from './phoneName'
import { openTab } from './navigation/ref'
import { notifyReadyToPlay } from './readyNotice'
import {
  syncDebugAppState,
  syncDebugBundle,
  syncDebugEnd,
  syncDebugFailure,
  syncDebugForeground,
  syncDebugStart,
  syncDebugUpload,
  syncDebugUploadError
} from './syncDebug'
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
  theme: UiTheme
  serverUrl: string
  /** Private Wi-Fi addresses learned from the home server. */
  lan: string[]
  /** Tailscale HTTPS address learned from the home server. */
  remote: string
  token: string
  tracks: PhoneTrack[]
  /** Download attempts started from the Get tab. Newest row first. */
  downloads: DownloadHistoryEntry[]
  /** Last home-server download job. Empty when no job is open. */
  pendingJobId: string
  pendingJobUrl: string
}

const EMPTY: SavedState = {
  autoSync: true,
  saveDebugReports: false,
  theme: DEFAULT_UI_THEME,
  serverUrl: '',
  lan: [],
  remote: '',
  token: '',
  tracks: [],
  downloads: [],
  pendingJobId: '',
  pendingJobUrl: ''
}

function canReach(state: SavedState): boolean {
  return Boolean(state.token.trim() && (state.serverUrl.trim() || state.remote.trim() || state.lan.length > 0))
}

const DOWNLOAD_LEAVE_WARNING =
  'Notifications are off. The download or sync can stop when you leave the app.'

type BackgroundHoldStatus = 'started' | 'failed' | 'unavailable'

async function beginSyncBackgroundWork(): Promise<{
  held: boolean
  status: BackgroundHoldStatus
  warning: string | null
}> {
  const warning = await downloadLeaveWarning()
  const native = pkNative()
  if (!native?.beginBackgroundWork) {
    return { held: false, status: 'unavailable', warning }
  }
  try {
    const held = await native.beginBackgroundWork()
    return {
      held,
      status: held ? 'started' : 'failed',
      warning: warning ?? (held ? null : DOWNLOAD_LEAVE_WARNING)
    }
  } catch {
    return { held: false, status: 'failed', warning: warning ?? DOWNLOAD_LEAVE_WARNING }
  }
}

async function endSyncBackgroundWork(held: boolean): Promise<void> {
  if (!held) return
  const native = pkNative()
  if (!native?.endBackgroundWork) return
  try {
    await native.endBackgroundWork()
  } catch {
    // The service is already stopped.
  }
}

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
  pullRefreshing: boolean
  searchMode: MutableRefObject<boolean>
  persist: (next: SavedState) => Promise<void>
  loadPage: (options: { q: string; dir: string; cursor: number; append: boolean }) => Promise<boolean>
  refreshMixes: () => Promise<PhoneMixLibrary>
  onRefreshPhone: () => Promise<void>
  onRefreshLibrary: () => Promise<void>
  onRefreshMix: () => Promise<void>
  onRefreshGet: () => Promise<void>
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
  const [pullRefreshing, setPullRefreshing] = useState(false)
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
  const retryQueuedUploadsRef = useRef<() => Promise<{ synced: number; failed: number }>>(async () => ({
    synced: 0,
    failed: 0
  }))
  const syncDebugWindow = useRef<string[]>([])
  const pullLock = useRef(false)
  const jobWatch = useRef(false)
  const historyId = useRef('')
  const busyRef = useRef(false)
  busyRef.current = busy

  urlRef.current = url
  codeRef.current = code
  queryRef.current = query
  folderPathRef.current = folderPath
  nextCursorRef.current = nextCursor
  mixesRef.current = mixes
  openMixIdRef.current = openMixId
  mixNameRef.current = mixName

  const persist = useCallback(async (next: SavedState) => {
    const saved = { ...next, theme: normalizeTheme(next.theme) }
    stateRef.current = saved
    setState(saved)
    const native = pkNative()
    if (!native) return
    await native.writeText('library.json', JSON.stringify(saved))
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

  const clearRoute = useCallback(() => {
    probeGen.current += 1
    routeRef.current = null
    probeFlight.current = null
  }, [])

  const reconnect = useCallback(async (): Promise<{
    session: { serverUrl: string; token: string; autoSync: boolean }
    versionNote: string | null
  }> => {
    clearRoute()
    const current = stateRef.current
    if (!canReach(current)) {
      return {
        session: { serverUrl: current.serverUrl.trim(), token: current.token, autoSync: current.autoSync },
        versionNote: null
      }
    }
    const session = await resolveSession(current)
    if (!session.serverUrl.trim() || !session.token.trim()) {
      throw new Error('Could not reach the home server.')
    }
    const health = await fetchHealth(session)
    const endpoints = readEndpointFields(health)
    const nextLan = endpoints.lan.length > 0 ? endpoints.lan : stateRef.current.lan
    const nextRemote = endpoints.remote || stateRef.current.remote
    if (nextLan.join('\n') !== stateRef.current.lan.join('\n') || nextRemote !== stateRef.current.remote) {
      await persist({ ...stateRef.current, lan: nextLan, remote: nextRemote })
    }
    return {
      session: { ...session, serverUrl: session.serverUrl },
      versionNote: versionMismatchMessage(health.version, packageJson.version)
    }
  }, [clearRoute, persist, resolveSession])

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

  const noteSyncDebug = useCallback(
    async (body: string) => {
      if (!stateRef.current.saveDebugReports) return
      syncDebugWindow.current = [...syncDebugWindow.current, body]
      await saveDebugReport(body)
    },
    [saveDebugReport]
  )

  const saveSyncDebugBundle = useCallback(async () => {
    if (!stateRef.current.saveDebugReports) return
    if (syncDebugWindow.current.length === 0) return
    await saveDebugReport(syncDebugBundle(syncDebugWindow.current))
  }, [saveDebugReport])

  const run = useCallback(
    async (target: string, current: SavedState) => {
      setBusy(true)
      setMessage('Downloading...')
      const native = pkNative()
      let held = false
      const startedAt = Date.now()
      const localId = `local-${startedAt}`
      const link = target.trim() || target
      historyId.current = localId
      try {
        await persist({
          ...stateRef.current,
          downloads: startDownload(readDownloadHistory(stateRef.current.downloads), {
            id: localId,
            url: link,
            startedAt
          })
        })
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
        const added = await downloadToPhone(target, await resolveSession(current), {
          onJobStarted: async (job) => {
            const downloads = attachJobId(
              readDownloadHistory(stateRef.current.downloads),
              historyId.current,
              job.id
            )
            historyId.current = job.id
            await persist({
              ...stateRef.current,
              pendingJobId: job.id,
              pendingJobUrl: job.url,
              downloads
            })
          }
        })
        const tracks = [
          ...added,
          ...stateRef.current.tracks.filter((track) => !added.some((item) => item.trackId === track.trackId))
        ]
        const green = added.filter((track) => track.syncState === 'synced').length
        const saved = `Saved ${added.length} track(s). ${green} synced to the home server.`
        await persist({
          ...stateRef.current,
          tracks,
          pendingJobId: '',
          pendingJobUrl: '',
          downloads: finishDownload(readDownloadHistory(stateRef.current.downloads), historyId.current, {
            status: 'done',
            message: saved,
            titles: added.map((track) => track.title),
            endedAt: Date.now()
          })
        })
        setMessage(saved)
        openTab('Phone')
        await notifyReadyToPlay(added.length, added.length === 1 ? added[0]?.title : '')
      } catch (error) {
        const text = error instanceof Error ? error.message : 'Download failed.'
        await persist({
          ...stateRef.current,
          downloads: finishDownload(readDownloadHistory(stateRef.current.downloads), historyId.current, {
            status: 'failed',
            message: text,
            titles: [],
            endedAt: Date.now()
          })
        }).catch(() => undefined)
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
    if (syncHold.current) return
    const pending = current.tracks.filter((track) => track.syncState !== 'synced')
    if (pending.length === 0) {
      setMessage('Every track is already on the home server.')
      return
    }
    setBusy(true)
    syncHold.current = true
    let index = 0
    syncDebugWindow.current = []
    const hold = await beginSyncBackgroundWork()
    if (hold.warning) setMessage(hold.warning)
    await noteSyncDebug(
      syncDebugStart({
        pending: pending.length,
        platform: Platform.OS,
        appState: String(AppState.currentState ?? ''),
        backgroundWork: hold.status
      })
    )
    try {
      const result = await syncAllTracks(
        current.tracks,
        async (track) => {
          index += 1
          setMessage(`Syncing ${index} of ${pending.length}: ${track.title}`)
          await noteSyncDebug(
            syncDebugUpload({
              index,
              total: pending.length,
              title: track.title,
              trackId: track.trackId,
              appState: String(AppState.currentState ?? '')
            })
          )
          try {
            await uploadTrack(track, await resolveSession(stateRef.current))
          } catch (error) {
            await noteSyncDebug(
              syncDebugUploadError({
                title: track.title,
                trackId: track.trackId,
                error: error instanceof Error ? error.message : 'Upload failed.',
                appState: String(AppState.currentState ?? '')
              })
            )
            throw error
          }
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
      await noteSyncDebug(
        syncDebugEnd({
          synced: result.synced,
          failed: result.failed,
          appState: String(AppState.currentState ?? ''),
          tracks: stateRef.current.tracks
        })
      )
      await saveSyncDebugBundle()
    } catch (error) {
      const text = error instanceof Error ? error.message : 'Sync failed.'
      setMessage(text)
      await noteSyncDebug(
        syncDebugFailure({
          error: text,
          appState: String(AppState.currentState ?? '')
        })
      )
      await saveSyncDebugBundle()
    } finally {
      await endSyncBackgroundWork(hold.held)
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
      return true
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Search failed.')
      return false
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
            if (typeof saved.pendingJobId !== 'string') saved.pendingJobId = ''
            if (typeof saved.pendingJobUrl !== 'string') saved.pendingJobUrl = ''
            saved.theme = normalizeTheme(saved.theme)
            saved.downloads = readDownloadHistory(saved.downloads)
            stateRef.current = saved
            setState(saved)
          } catch {
            // Keep the empty library when the file is damaged.
          }
        }
        await refreshLibrary()
        await resumeAutoSync()
        await take(await native.consumeShare())
      }
      await take(await Linking.getInitialURL())
    }
    const resumeAutoSync = async () => {
      const current = stateRef.current
      if (!current.autoSync || !canReach(current)) return
      if (syncHold.current || busyRef.current) return
      try {
        await retryQueuedUploadsRef.current()
      } catch {
        // Keep the phone usable when a resume upload fails.
      }
    }
    void boot()
    const linkSub = Linking.addEventListener('url', (event) => {
      void take(event.url)
    })
    const appSub = AppState.addEventListener('change', (next) => {
      if (stateRef.current.saveDebugReports && (syncHold.current || next !== 'active')) {
        void noteSyncDebug(
          syncDebugAppState({
            next: String(next),
            syncing: syncHold.current,
            tracks: stateRef.current.tracks
          })
        )
      }
      if (next !== 'active') return
      if (stateRef.current.saveDebugReports) {
        void noteSyncDebug(
          syncDebugForeground({
            appState: String(next),
            tracks: stateRef.current.tracks
          })
        )
      }
      clearRoute()
      void (async () => {
        await refreshLibrary()
        await resumeAutoSync()
      })()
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
  }, [clearRoute, noteSyncDebug, refreshLibrary, run])

  const refreshMixes = useCallback(async () => {
    const library = await fetchMixes(await resolveSession(stateRef.current))
    setMixes(library)
    setOpenMixId((current) =>
      current && library.mixes.some((mix) => mix.id === current) ? current : library.activeMixId
    )
    return library
  }, [resolveSession])

  const finishServerJob = useCallback(
    async (
      job: ServerJobView,
      session: { serverUrl: string; token: string; autoSync: boolean }
    ): Promise<string> => {
      if (jobWatch.current) return job.message
      jobWatch.current = true
      setBusy(true)
      try {
        const ready = ensureJobDownload(readDownloadHistory(stateRef.current.downloads), {
          id: job.id,
          url: job.url || stateRef.current.pendingJobUrl,
          startedAt: job.startedAt
        })
        if (ready !== stateRef.current.downloads) {
          await persist({ ...stateRef.current, downloads: ready })
        }
        historyId.current = job.id
        let done = job
        if (done.status === 'running') {
          setMessage(done.message || 'Downloading on the home server.')
          done = await waitForJob(session, done.id)
        }
        if (done.status === 'error') {
          await persist({ ...stateRef.current, pendingJobId: '', pendingJobUrl: '' })
          throw new Error(done.message || 'The home server could not download this link.')
        }
        const missing = missingJobTracks(
          done,
          stateRef.current.tracks.map((track) => track.trackId)
        )
        const added =
          missing.length > 0 ? await pullJobTracks(session, missing, done.url || stateRef.current.pendingJobUrl) : []
        const tracks = [
          ...added,
          ...stateRef.current.tracks.filter((track) => !added.some((item) => item.trackId === track.trackId))
        ]
        const saved =
          added.length > 0
            ? `Saved ${added.length} track(s). ${added.length} synced to the home server.`
            : 'The download is already on this phone.'
        await persist({
          ...stateRef.current,
          tracks,
          pendingJobId: '',
          pendingJobUrl: '',
          downloads: finishDownload(readDownloadHistory(stateRef.current.downloads), job.id, {
            status: 'done',
            message: saved,
            titles: added.map((track) => track.title),
            endedAt: Date.now()
          })
        })
        if (added.length > 0) {
          setMessage(saved)
          openTab('Phone')
          await notifyReadyToPlay(added.length, added.length === 1 ? added[0]?.title : '')
          return saved
        }
        setMessage(saved)
        return saved
      } catch (error) {
        const text = error instanceof Error ? error.message : 'Could not finish the download.'
        await persist({
          ...stateRef.current,
          downloads: finishDownload(readDownloadHistory(stateRef.current.downloads), job.id, {
            status: 'failed',
            message: text,
            titles: [],
            endedAt: Date.now()
          })
        }).catch(() => undefined)
        setMessage(text)
        return text
      } finally {
        jobWatch.current = false
        setBusy(false)
      }
    },
    [persist]
  )

  const retryQueuedUploads = useCallback(async () => {
    const current = stateRef.current
    if (!current.autoSync || !canReach(current)) return { synced: 0, failed: 0 }
    if (syncHold.current) return { synced: 0, failed: 0 }
    const requeued = requeueAfterReconnect(current.tracks, true)
    if (requeued.some((track, index) => track.syncState !== current.tracks[index]?.syncState)) {
      await persist({ ...current, tracks: requeued })
    }
    const pending = stateRef.current.tracks.filter((track) => track.syncState === 'queued')
    if (pending.length === 0) return { synced: 0, failed: 0 }
    syncHold.current = true
    const hold = await beginSyncBackgroundWork()
    try {
      return await syncQueuedTracks(
        stateRef.current.tracks,
        async (track) => {
          await uploadTrack(track, await resolveSession(stateRef.current))
        },
        async (tracks) => {
          await persist({ ...stateRef.current, tracks })
        }
      )
    } finally {
      await endSyncBackgroundWork(hold.held)
      syncHold.current = false
      void refreshLibrary()
    }
  }, [persist, refreshLibrary, resolveSession])
  retryQueuedUploadsRef.current = retryQueuedUploads

  const runPull = useCallback(async (work: () => Promise<void>) => {
    if (pullLock.current) return
    pullLock.current = true
    setPullRefreshing(true)
    try {
      await work()
    } finally {
      pullLock.current = false
      setPullRefreshing(false)
    }
  }, [])

  const onRefreshPhone = useCallback(async () => {
    await runPull(async () => {
      let versionNote: string | null = null
      let reachError = ''
      if (canReach(stateRef.current)) {
        try {
          versionNote = (await reconnect()).versionNote
        } catch (error) {
          reachError = error instanceof Error ? error.message : 'Could not reach the home server.'
        }
      }
      await refreshLibrary()
      let retryNote = 'Updated tracks on this phone.'
      if (!reachError && stateRef.current.autoSync && canReach(stateRef.current)) {
        try {
          const result = await retryQueuedUploads()
          if (result.failed > 0) retryNote = `Updated this phone. ${result.failed} upload(s) failed.`
          else if (result.synced > 0) retryNote = `Updated this phone. Synced ${result.synced} track(s).`
        } catch (error) {
          retryNote = error instanceof Error ? error.message : 'Sync failed.'
        }
      }
      setMessage(joinRefreshMessage(reachError || retryNote, versionNote))
    })
  }, [reconnect, refreshLibrary, retryQueuedUploads, runPull])

  const onRefreshLibrary = useCallback(async () => {
    await runPull(async () => {
      try {
        const { versionNote } = await reconnect()
        clearCoverArtCache()
        const loaded = await loadPage({
          q: searchMode.current ? submittedQueryRef.current : '',
          dir: folderPathRef.current,
          cursor: 0,
          append: false
        })
        if (loaded && versionNote) setMessage(joinRefreshMessage('Home library', versionNote))
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Could not refresh the library.')
      }
    })
  }, [loadPage, reconnect, runPull])

  const onRefreshMix = useCallback(async () => {
    await runPull(async () => {
      try {
        const { versionNote } = await reconnect()
        clearCoverArtCache()
        await refreshMixes()
        setMessage(joinRefreshMessage('Updated mixes.', versionNote))
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Could not load mixes.')
      }
    })
  }, [reconnect, refreshMixes, runPull])

  const onRefreshGet = useCallback(async () => {
    await runPull(async () => {
      try {
        const { session, versionNote } = await reconnect()
        if (!session.serverUrl.trim() || !session.token.trim()) {
          setMessage(joinRefreshMessage('Pair this phone with the home server first.', versionNote))
          return
        }
        const storedId = stateRef.current.pendingJobId.trim()
        let stored: ServerJobView | null = null
        if (storedId) {
          stored = await fetchJob(session, storedId)
          if (!stored) {
            await persist({ ...stateRef.current, pendingJobId: '', pendingJobUrl: '' })
          }
        }
        const jobs = stored ? [] : await listJobs(session)
        const job = pickResumeJob({ stored, jobs })
        if (!job) {
          setMessage(joinRefreshMessage('No download is running.', versionNote))
          return
        }
        if (!storedId || storedId !== job.id) {
          await persist({ ...stateRef.current, pendingJobId: job.id, pendingJobUrl: job.url })
        }
        if (job.status === 'running') {
          setMessage(joinRefreshMessage(job.message || 'Downloading on the home server.', versionNote))
          if (!busyRef.current && !jobWatch.current) void finishServerJob(job, session)
          return
        }
        if (busyRef.current || jobWatch.current) {
          setMessage(joinRefreshMessage(job.message, versionNote))
          return
        }
        const doneNote = await finishServerJob(job, session)
        setMessage(joinRefreshMessage(doneNote, versionNote))
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Could not check the download.')
      }
    })
  }, [finishServerJob, persist, reconnect, runPull])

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
    pullRefreshing,
    searchMode,
    persist,
    loadPage,
    refreshMixes,
    onRefreshPhone,
    onRefreshLibrary,
    onRefreshMix,
    onRefreshGet,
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
