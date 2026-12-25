import React from 'react'
import { AppState, Platform, RefreshControl } from 'react-native'
import ReactTestRenderer from 'react-test-renderer'
import App from '../App'
import {
  downloadToPhone,
  fetchHealth,
  fetchJob,
  fetchLibrary,
  fetchMixes,
  listJobs,
  sendPhoneReport,
  uploadTrack,
  waitForJob
} from '../src/engine'
import { pkNative } from '../src/native'

jest.mock('react-native-safe-area-context', () => {
  const react = require('react')
  const { View } = require('react-native')
  const insets = { top: 0, right: 0, bottom: 0, left: 0 }
  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
    SafeAreaView: ({ children, style }: { children: React.ReactNode; style?: object }) =>
      react.createElement(View, { style }, children),
    useSafeAreaInsets: () => insets,
    SafeAreaInsetsContext: react.createContext(insets),
    initialWindowMetrics: { insets, frame: { x: 0, y: 0, width: 390, height: 844 } }
  }
})

jest.mock('../src/engine', () => ({
  downloadToPhone: jest.fn(async () => []),
  pairWithServer: jest.fn(async () => ({ token: 'token', lan: [], remote: '' })),
  pullFromServer: jest.fn(async () => {
    throw new Error('not used')
  }),
  fetchLibrary: jest.fn(async () => ({ tracks: [], folders: [], nextCursor: null })),
  fetchMixes: jest.fn(async () => ({ mixes: [], activeMixId: '' })),
  fetchHealth: jest.fn(async () => ({
    ok: true,
    name: 'pk-tunez',
    version: '1.2.0-beta.12',
    tracks: 0,
    lan: [],
    remote: null
  })),
  fetchJob: jest.fn(async () => null),
  listJobs: jest.fn(async () => []),
  waitForJob: jest.fn(async () => ({
    id: 'job1',
    url: 'https://youtu.be/abc',
    status: 'done',
    message: 'Download finished.',
    startedAt: 1,
    trackIds: []
  })),
  pullJobTracks: jest.fn(async () => []),
  createServerMix: jest.fn(async () => ({ mixes: [], activeMixId: '' })),
  deleteServerMix: jest.fn(async () => ({ mixes: [], activeMixId: '' })),
  saveServerMix: jest.fn(async () => ({ id: 'mix', name: 'Mix', tracks: [] })),
  randomServerTrack: jest.fn(async () => {
    throw new Error('not used')
  }),
  uploadTrack: jest.fn(async () => undefined),
  sendPhoneReport: jest.fn(async () => undefined)
}))

jest.mock('../src/native', () => {
  const readText = jest.fn(async () => '')
  const writeText = jest.fn(async () => true)
  const saveTextFile = jest.fn(async () => 'saved.txt')
  const beginBackgroundWork = jest.fn(async () => true)
  const endBackgroundWork = jest.fn(async () => true)
  const notifyReady = jest.fn(async () => true)
  const relocateTracks = jest.fn(async (paths: string[]) => paths)
  const openFile = jest.fn(async () => true)
  return {
    pkNative: () => ({
      musicDir: async () => '/music',
      consumeShare: async () => null,
      readText,
      writeText,
      downloadToFile: async () => '/music/song.m4a',
      uploadFile: async () => ({ status: 200, body: '{"duplicate":false}' }),
      saveTextFile,
      beginBackgroundWork,
      endBackgroundWork,
      notifyReady,
      relocateTracks,
      openFile
    })
  }
})

let renderer: ReactTestRenderer.ReactTestRenderer | undefined

function tabHosts() {
  return renderer!.root.findAll(
    (node) =>
      node.props?.accessibilityRole === 'tab' && typeof node.props.accessibilityLabel === 'string'
  )
}

function tabLabels() {
  return [...new Set(tabHosts().map((node) => String(node.props.accessibilityLabel)))]
}

function pressTab(label: string) {
  const host = tabHosts().find((node) => node.props.accessibilityLabel === label)
  let current = host
  while (current) {
    if (typeof current.props?.onPress === 'function') {
      current.props.onPress()
      return
    }
    current = current.parent ?? undefined
  }
  throw new Error(`No press handler for ${label}`)
}

async function flushUi() {
  await ReactTestRenderer.act(async () => {
    await new Promise<void>((resolve) => {
      setTimeout(() => resolve(), 50)
    })
  })
}

function treeText() {
  return renderer!.root
    .findAll((node) => Array.isArray(node.children) && node.children.some((child) => typeof child === 'string'))
    .flatMap((node) => node.children)
    .filter((child): child is string => typeof child === 'string')
    .join('\n')
}

function nativeMocks() {
  const native = pkNative()
  if (!native) throw new Error('Native mock is missing.')
  return {
    readText: native.readText as jest.Mock,
    writeText: native.writeText as jest.Mock,
    saveTextFile: native.saveTextFile as jest.Mock,
    beginBackgroundWork: native.beginBackgroundWork as jest.Mock,
    endBackgroundWork: native.endBackgroundWork as jest.Mock,
    notifyReady: native.notifyReady as jest.Mock,
    relocateTracks: native.relocateTracks as jest.Mock,
    openFile: native.openFile as jest.Mock
  }
}

beforeEach(() => {
  const { readText, writeText, saveTextFile } = nativeMocks()
  readText.mockReset()
  readText.mockImplementation(async () => '')
  writeText.mockReset()
  writeText.mockImplementation(async () => true)
  saveTextFile.mockReset()
  saveTextFile.mockImplementation(async () => 'saved.txt')
  const { beginBackgroundWork, endBackgroundWork } = nativeMocks()
  beginBackgroundWork.mockReset()
  beginBackgroundWork.mockImplementation(async () => true)
  endBackgroundWork.mockReset()
  endBackgroundWork.mockImplementation(async () => true)
  const { notifyReady } = nativeMocks()
  notifyReady.mockReset()
  notifyReady.mockImplementation(async () => true)
  const { relocateTracks } = nativeMocks()
  relocateTracks.mockReset()
  relocateTracks.mockImplementation(async (paths: string[]) => paths)
  const { openFile } = nativeMocks()
  openFile.mockReset()
  openFile.mockImplementation(async () => true)
  ;(downloadToPhone as jest.Mock).mockReset()
  ;(downloadToPhone as jest.Mock).mockResolvedValue([])
  ;(sendPhoneReport as jest.Mock).mockReset()
  ;(sendPhoneReport as jest.Mock).mockResolvedValue(undefined)
  ;(fetchHealth as jest.Mock).mockReset()
  ;(fetchHealth as jest.Mock).mockResolvedValue({
    ok: true,
    name: 'pk-tunez',
    version: '1.2.0-beta.12',
    tracks: 0,
    lan: [],
    remote: null
  })
  ;(fetchLibrary as jest.Mock).mockReset()
  ;(fetchLibrary as jest.Mock).mockResolvedValue({ tracks: [], folders: [], nextCursor: null })
  ;(fetchMixes as jest.Mock).mockReset()
  ;(fetchMixes as jest.Mock).mockResolvedValue({ mixes: [], activeMixId: '' })
  ;(fetchJob as jest.Mock).mockReset()
  ;(fetchJob as jest.Mock).mockResolvedValue(null)
  ;(listJobs as jest.Mock).mockReset()
  ;(listJobs as jest.Mock).mockResolvedValue([])
  ;(uploadTrack as jest.Mock).mockReset()
  ;(uploadTrack as jest.Mock).mockResolvedValue(undefined)
  ;(waitForJob as jest.Mock).mockReset()
  ;(waitForJob as jest.Mock).mockResolvedValue({
    id: 'job1',
    url: 'https://youtu.be/abc',
    status: 'done',
    message: 'Download finished.',
    startedAt: 1,
    trackIds: []
  })
})

async function renderApp() {
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<App />)
  })
  await flushUi()
  return renderer!
}

afterEach(async () => {
  await flushUi()
  if (renderer) {
    await ReactTestRenderer.act(async () => {
      renderer?.unmount()
    })
    renderer = undefined
  }
})

function appLogos() {
  return renderer!.root.findAll(
    (node) =>
      node.props?.accessibilityLabel === 'PK-Tunez' &&
      String(node.props?.source?.testUri ?? '').includes('assets/icons/icon.png')
  )
}

test('shows the app logo and the menu button', async () => {
  await renderApp()
  expect(appLogos().length).toBeGreaterThan(0)
  expect(renderer!.root.findAll((node) => node.props?.accessibilityLabel === 'Open menu').length).toBeGreaterThan(0)
})

test('puts Get, Phone, Library, and Mix on the bottom bar', async () => {
  await renderApp()
  expect(tabLabels().sort()).toEqual(['Get', 'Library', 'Mix', 'Phone'])
})

test('opens a tab from the bottom bar', async () => {
  await renderApp()
  await ReactTestRenderer.act(async () => {
    pressTab('Phone')
  })
  await flushUi()
  const text = renderer!.root
    .findAll((node) => Array.isArray(node.children) && node.children.some((child) => typeof child === 'string'))
    .flatMap((node) => node.children)
    .filter((child): child is string => typeof child === 'string')
  expect(text).toContain('No tracks on this phone yet.')
})

function autoSyncSwitch() {
  return renderer!.root.find((node) => node.props?.accessibilityLabel === 'Auto-sync')
}

test('opens Pair and About from the menu', async () => {
  await renderApp()
  const menu = renderer!.root.find((node) => node.props?.accessibilityLabel === 'Open menu')
  await ReactTestRenderer.act(async () => {
    menu.props.onPress()
  })
  const tree = treeText()
  expect(tree).toContain('Pair')
  expect(tree).toContain('About')
  expect(tree).toContain('Save debug reports')
  expect(tree.split('Auto-sync').length - 1).toBe(1)
  expect(autoSyncSwitch().props.value).toBe(true)
  expect(appLogos().length).toBeGreaterThan(1)
  const pair = renderer!.root.find((node) => node.props?.accessibilityLabel === 'Pair')
  await ReactTestRenderer.act(async () => {
    pair.props.onPress()
  })
  expect(treeText()).toContain('Home server address from the PSI menu.')
  expect(tabLabels()).not.toContain('Pair')
})

async function openMenu() {
  const menu = renderer!.root.find((node) => node.props?.accessibilityLabel === 'Open menu')
  await ReactTestRenderer.act(async () => {
    menu.props.onPress()
  })
}

async function startDownload(url = 'https://soundcloud.com/a/b') {
  await ReactTestRenderer.act(async () => {
    renderer!.root.findByProps({ placeholder: 'YouTube or SoundCloud link' }).props.onChangeText(url)
  })
  await ReactTestRenderer.act(async () => {
    renderer!.root.findByProps({ accessibilityLabel: 'Download' }).props.onPress()
  })
  await flushUi()
}

async function failDownload() {
  ;(downloadToPhone as jest.Mock).mockRejectedValueOnce(new Error('offline'))
  await startDownload()
}

test('shows Auto-sync on Get and starts it on', async () => {
  await renderApp()
  expect(treeText()).toContain('Auto-sync')
  expect(autoSyncSwitch().props.value).toBe(true)
})

test('saves Auto-sync off from the Get tab', async () => {
  await renderApp()
  await ReactTestRenderer.act(async () => {
    autoSyncSwitch().props.onValueChange(false)
  })
  await flushUi()
  expect(autoSyncSwitch().props.value).toBe(false)
  expect(nativeMocks().writeText).toHaveBeenCalledWith(
    'library.json',
    expect.stringContaining('"autoSync":false')
  )
})

test('shows an empty download history on Get', async () => {
  await renderApp()
  const tree = treeText()
  expect(tree).toContain('Download history')
  expect(tree).toContain('No downloads yet.')
})

test('shows a saved download on the Get history', async () => {
  ;(downloadToPhone as jest.Mock).mockResolvedValue([
    { trackId: '1', title: 'Snowman', syncState: 'synced' }
  ])
  await renderApp()
  await startDownload('https://soundcloud.com/a/b')
  const tree = treeText()
  expect(tree).toContain('https://soundcloud.com/a/b')
  expect(tree).toContain('Snowman')
  expect(tree).toContain('Done')
  expect(tree).not.toContain('No downloads yet.')
  expect(nativeMocks().writeText).toHaveBeenCalledWith(
    'library.json',
    expect.stringContaining('"status":"done"')
  )
})

test('shows a failed download on the Get history', async () => {
  await renderApp()
  await failDownload()
  const tree = treeText()
  expect(tree).toContain('https://soundcloud.com/a/b')
  expect(tree).toContain('Failed')
  expect(tree).toContain('offline')
  expect(nativeMocks().writeText).toHaveBeenCalledWith(
    'library.json',
    expect.stringContaining('"status":"failed"')
  )
})

test('loads a saved Auto-sync off value on Get', async () => {
  nativeMocks().readText.mockImplementation(async () =>
    JSON.stringify({
      autoSync: false,
      saveDebugReports: false,
      serverUrl: '',
      token: '',
      tracks: []
    })
  )
  await renderApp()
  expect(autoSyncSwitch().props.value).toBe(false)
})

test('starts save debug reports off', async () => {
  await renderApp()
  await openMenu()
  const control = renderer!.root.find((node) => node.props?.accessibilityLabel === 'Save debug reports')
  expect(control.props.value).toBe(false)
  expect(treeText()).toContain(
    'When this is on, failed downloads and Sync all events save a report on this phone and on the home server.'
  )
})

test('does not save a debug report when the switch is off', async () => {
  await renderApp()
  await failDownload()
  expect(nativeMocks().saveTextFile).not.toHaveBeenCalled()
  expect(sendPhoneReport).not.toHaveBeenCalled()
  expect(nativeMocks().beginBackgroundWork).toHaveBeenCalledTimes(1)
  expect(nativeMocks().endBackgroundWork).toHaveBeenCalledTimes(1)
  expect(nativeMocks().notifyReady).not.toHaveBeenCalled()
  expect(treeText()).toContain('offline')
})

test('saves a debug report after a failed download when the switch is on', async () => {
  nativeMocks().readText.mockImplementation(async () =>
    JSON.stringify({
      autoSync: true,
      saveDebugReports: true,
      serverUrl: 'https://home.example.com',
      token: 'secret',
      tracks: []
    })
  )
  await renderApp()
  await openMenu()
  const control = renderer!.root.find((node) => node.props?.accessibilityLabel === 'Save debug reports')
  expect(control.props.value).toBe(true)
  await failDownload()
  expect(nativeMocks().saveTextFile).toHaveBeenCalledWith(
    expect.stringMatching(/^pk-tunez-\d+\.txt$/),
    expect.stringContaining('offline')
  )
  expect(sendPhoneReport).toHaveBeenCalledWith(
    expect.objectContaining({ serverUrl: 'https://home.example.com', token: 'secret' }),
    expect.stringContaining('offline')
  )
  expect(nativeMocks().beginBackgroundWork).toHaveBeenCalledTimes(1)
  expect(nativeMocks().endBackgroundWork).toHaveBeenCalledTimes(1)
  const reportOrder = (sendPhoneReport as jest.Mock).mock.invocationCallOrder[0]
  const endOrder = nativeMocks().endBackgroundWork.mock.invocationCallOrder[0]
  expect(reportOrder).toBeLessThan(endOrder)
  const tree = treeText()
  expect(tree).toContain('offline')
  expect(tree).toContain('Saved the report on this phone and on the home server.')
})

test('holds background work around a successful download', async () => {
  const steps: string[] = []
  nativeMocks().beginBackgroundWork.mockImplementation(async () => {
    steps.push('begin')
    return true
  })
  nativeMocks().endBackgroundWork.mockImplementation(async () => {
    steps.push('end')
    return true
  })
  ;(downloadToPhone as jest.Mock).mockImplementation(async () => {
    steps.push('download')
    return []
  })
  await renderApp()
  await startDownload()
  expect(steps).toEqual(['begin', 'download', 'end'])
  expect(nativeMocks().notifyReady).not.toHaveBeenCalled()
})

test('posts one ready notice after a track is saved', async () => {
  AppState.currentState = 'background'
  ;(downloadToPhone as jest.Mock).mockResolvedValue([
    { trackId: '1', title: 'Snowman', syncState: 'synced' }
  ])
  await renderApp()
  await startDownload()
  expect(nativeMocks().notifyReady).toHaveBeenCalledTimes(1)
  expect(nativeMocks().notifyReady).toHaveBeenCalledWith('Ready to play', 'Snowman is ready to play.')
  const downloadOrder = (downloadToPhone as jest.Mock).mock.invocationCallOrder[0]
  const noticeOrder = nativeMocks().notifyReady.mock.invocationCallOrder[0]
  const endOrder = nativeMocks().endBackgroundWork.mock.invocationCallOrder[0]
  expect(downloadOrder).toBeLessThan(noticeOrder)
  expect(noticeOrder).toBeLessThan(endOrder)
})

test('does not post a ready notice while the app is open', async () => {
  AppState.currentState = 'active'
  ;(downloadToPhone as jest.Mock).mockResolvedValue([
    { trackId: '1', title: 'Snowman', syncState: 'synced' }
  ])
  await renderApp()
  await startDownload()
  expect(nativeMocks().notifyReady).not.toHaveBeenCalled()
  expect(treeText()).toContain('Saved 1 track(s).')
})

function refreshControl(label: string) {
  return renderer!.root.find((node) => node.props?.accessibilityLabel === label)
}

async function pullRefresh(label: string) {
  await ReactTestRenderer.act(async () => {
    refreshControl(label).props.onRefresh()
  })
  await flushUi()
}

const pairedLibrary = {
  autoSync: true,
  saveDebugReports: false,
  serverUrl: 'https://home.example.com',
  lan: [],
  remote: 'https://home.example.com',
  token: 'secret',
  pendingJobId: '',
  pendingJobUrl: '',
  tracks: [
    {
      trackId: 'local-1',
      title: 'Snowman',
      artist: 'Ness',
      url: 'https://youtu.be/1',
      source: 'youtube',
      fileName: 'Snowman.m4a',
      filePath: '/music/Snowman.m4a',
      sizeBytes: 4,
      syncState: 'failed',
      error: 'offline',
      addedAt: 1
    },
    {
      trackId: 'keep-local',
      title: 'Local Song',
      artist: 'Ness',
      url: 'https://youtu.be/2',
      source: 'youtube',
      fileName: 'Local.m4a',
      filePath: '/music/Local.m4a',
      sizeBytes: 4,
      syncState: 'local',
      addedAt: 2
    }
  ]
}

test('each tab has a pull-down refresh control', async () => {
  await renderApp()
  expect(refreshControl('Refresh Get')).toBeTruthy()
  expect(refreshControl('Refresh Phone')).toBeTruthy()
  expect(refreshControl('Refresh Library')).toBeTruthy()
  expect(refreshControl('Refresh Mix')).toBeTruthy()
})

test('Phone refresh rescans files and retries a failed Auto-sync upload', async () => {
  nativeMocks().readText.mockImplementation(async () => JSON.stringify(pairedLibrary))
  ;(uploadTrack as jest.Mock).mockRejectedValueOnce(new Error('offline'))
  await renderApp()
  await ReactTestRenderer.act(async () => {
    pressTab('Phone')
  })
  await flushUi()
  nativeMocks().relocateTracks.mockClear()
  nativeMocks().beginBackgroundWork.mockClear()
  nativeMocks().endBackgroundWork.mockClear()
  await pullRefresh('Refresh Phone')
  expect(fetchHealth).toHaveBeenCalled()
  expect(nativeMocks().relocateTracks).toHaveBeenCalled()
  expect(uploadTrack).toHaveBeenCalledWith(
    expect.objectContaining({ trackId: 'local-1' }),
    expect.objectContaining({ token: 'secret' })
  )
  expect(uploadTrack).not.toHaveBeenCalledWith(
    expect.objectContaining({ trackId: 'keep-local' }),
    expect.anything()
  )
  expect(nativeMocks().beginBackgroundWork).toHaveBeenCalled()
  expect(nativeMocks().endBackgroundWork).toHaveBeenCalled()
})

test('Library refresh reloads the current page', async () => {
  nativeMocks().readText.mockImplementation(async () => JSON.stringify(pairedLibrary))
  await renderApp()
  await ReactTestRenderer.act(async () => {
    pressTab('Library')
  })
  await flushUi()
  ;(fetchLibrary as jest.Mock).mockClear()
  await pullRefresh('Refresh Library')
  expect(fetchHealth).toHaveBeenCalled()
  expect(fetchLibrary).toHaveBeenCalledWith(
    expect.objectContaining({ token: 'secret' }),
    expect.objectContaining({ cursor: 0 })
  )
})

test('Mix refresh reloads mixes', async () => {
  nativeMocks().readText.mockImplementation(async () => JSON.stringify(pairedLibrary))
  await renderApp()
  await ReactTestRenderer.act(async () => {
    pressTab('Mix')
  })
  await flushUi()
  ;(fetchMixes as jest.Mock).mockClear()
  await pullRefresh('Refresh Mix')
  expect(fetchHealth).toHaveBeenCalled()
  expect(fetchMixes).toHaveBeenCalled()
})

function pressableWithLabel(scope: { findAll: (predicate: (node: ReactTestRenderer.ReactTestInstance) => boolean) => ReactTestRenderer.ReactTestInstance[] }, label: string) {
  const match = scope.findAll(
    (node) =>
      node.props?.accessibilityRole === 'button' &&
      node.props?.accessibilityLabel === label &&
      typeof node.props?.onPress === 'function'
  )[0]
  if (!match) throw new Error(`No button labeled ${label}`)
  return match
}

function screenScope(marker: (node: ReactTestRenderer.ReactTestInstance) => boolean) {
  const start = renderer!.root.findAll(marker)[0]
  if (!start) throw new Error('Screen marker is missing')
  let scope: ReactTestRenderer.ReactTestInstance | null = start.parent
  while (scope) {
    const hasPhone = scope.findAll((node) => node.props?.accessibilityLabel === 'Search tracks on this phone').length > 0
    const hasLibrary = scope.findAll((node) => node.props?.placeholder === 'Search the home server').length > 0
    if (hasPhone !== hasLibrary) return scope
    scope = scope.parent
  }
  throw new Error('Screen scope is missing')
}

function randomizerButton() {
  return pressableWithLabel(
    screenScope((node) => node.props?.accessibilityLabel === 'Search tracks on this phone'),
    'RANDOMIZER'
  )
}

function libraryRandomButton() {
  const scope = screenScope((node) => node.props?.placeholder === 'Search the home server')
  const labels = ['RANDOMIZER', 'RANDOMIZE FROM THIS FOLDER', 'RANDOMIZE FROM RESULTS']
  for (const label of labels) {
    const match = scope.findAll(
      (node) =>
        node.props?.accessibilityRole === 'button' &&
        node.props?.accessibilityLabel === label &&
        typeof node.props?.onPress === 'function'
    )[0]
    if (match) return match
  }
  throw new Error('Library random button is missing')
}

async function openPhoneTab() {
  await ReactTestRenderer.act(async () => {
    pressTab('Phone')
  })
  await flushUi()
}

test('Phone tab shows RANDOMIZER', async () => {
  await renderApp()
  await openPhoneTab()
  expect(randomizerButton()).toBeTruthy()
})

test('RANDOMIZER opens a track from the phone list', async () => {
  nativeMocks().readText.mockImplementation(async () => JSON.stringify(pairedLibrary))
  await renderApp()
  await openPhoneTab()
  const random = jest.spyOn(Math, 'random').mockReturnValue(0)
  await ReactTestRenderer.act(async () => {
    randomizerButton().props.onPress()
  })
  await flushUi()
  random.mockRestore()
  expect(nativeMocks().openFile).toHaveBeenCalledWith('/music/Snowman.m4a')
})

test('RANDOMIZER stays inside the current phone search', async () => {
  nativeMocks().readText.mockImplementation(async () => JSON.stringify(pairedLibrary))
  await renderApp()
  await openPhoneTab()
  await ReactTestRenderer.act(async () => {
    renderer!.root.findByProps({ accessibilityLabel: 'Search tracks on this phone' }).props.onChangeText('Local')
  })
  await flushUi()
  await ReactTestRenderer.act(async () => {
    randomizerButton().props.onPress()
  })
  await flushUi()
  expect(nativeMocks().openFile).toHaveBeenCalledWith('/music/Local.m4a')
})

test('RANDOMIZER is off when the phone has no tracks', async () => {
  await renderApp()
  await openPhoneTab()
  expect(randomizerButton().props.disabled).toBe(true)
  await ReactTestRenderer.act(async () => {
    randomizerButton().props.onPress()
  })
  await flushUi()
  expect(nativeMocks().openFile).not.toHaveBeenCalled()
})

async function openLibraryTab() {
  await ReactTestRenderer.act(async () => {
    pressTab('Library')
  })
  await flushUi()
}

function pressTreeText(text: string) {
  const node = renderer!.root.findAll((item) => item.children.includes(text))[0]
  let current: ReactTestRenderer.ReactTestInstance | null | undefined = node
  while (current) {
    if (typeof current.props?.onPress === 'function') {
      current.props.onPress()
      return
    }
    current = current.parent
  }
  throw new Error(`No press handler for ${text}`)
}

test('Library root shows RANDOMIZER', async () => {
  nativeMocks().readText.mockImplementation(async () => JSON.stringify(pairedLibrary))
  await renderApp()
  await openLibraryTab()
  expect(libraryRandomButton().props.accessibilityLabel).toBe('RANDOMIZER')
})

test('Library folder shows RANDOMIZE FROM THIS FOLDER', async () => {
  nativeMocks().readText.mockImplementation(async () => JSON.stringify(pairedLibrary))
  ;(fetchLibrary as jest.Mock).mockResolvedValue({
    tracks: [],
    folders: [{ name: 'Lunatik Nation', path: 'Lunatik Nation', trackCount: 2 }],
    nextCursor: null
  })
  await renderApp()
  await openLibraryTab()
  await ReactTestRenderer.act(async () => {
    pressTreeText('Lunatik Nation')
  })
  await flushUi()
  expect(libraryRandomButton().props.accessibilityLabel).toBe('RANDOMIZE FROM THIS FOLDER')
})

test('Library search shows RANDOMIZE FROM RESULTS', async () => {
  nativeMocks().readText.mockImplementation(async () => JSON.stringify(pairedLibrary))
  await renderApp()
  await openLibraryTab()
  await ReactTestRenderer.act(async () => {
    renderer!.root.findByProps({ placeholder: 'Search the home server' }).props.onChangeText('snow')
  })
  await ReactTestRenderer.act(async () => {
    renderer!.root.findByProps({ accessibilityLabel: 'Search' }).props.onPress()
  })
  await flushUi()
  expect(libraryRandomButton().props.accessibilityLabel).toBe('RANDOMIZE FROM RESULTS')
})

test('Get refresh resumes a running download job', async () => {
  nativeMocks().readText.mockImplementation(async () =>
    JSON.stringify({ ...pairedLibrary, pendingJobId: 'job-run', pendingJobUrl: 'https://youtu.be/abc' })
  )
  ;(fetchJob as jest.Mock).mockResolvedValue({
    id: 'job-run',
    url: 'https://youtu.be/abc',
    status: 'running',
    message: 'Downloading on the home server.',
    startedAt: 1
  })
  ;(waitForJob as jest.Mock).mockImplementation(() => new Promise(() => undefined))
  await renderApp()
  await pullRefresh('Refresh Get')
  expect(fetchHealth).toHaveBeenCalled()
  expect(fetchJob).toHaveBeenCalledWith(expect.objectContaining({ token: 'secret' }), 'job-run')
  expect(treeText()).toContain('Downloading on the home server.')
})

test('loads saved phone tracks when library.json still has a leftover theme field', async () => {
  nativeMocks().readText.mockImplementation(async () =>
    JSON.stringify({ ...pairedLibrary, theme: 'forsyth' })
  )
  await renderApp()
  await ReactTestRenderer.act(async () => {
    pressTab('Phone')
  })
  await flushUi()
  expect(treeText()).toContain('Snowman')
  expect(treeText()).toContain('Local Song')
})

function themeOption(label: string) {
  return renderer!.root.find((node) => node.props?.accessibilityLabel === label)
}

test('shows Theme and the three looks in the menu', async () => {
  await renderApp()
  await openMenu()
  const tree = treeText()
  expect(tree).toContain('Theme')
  expect(tree).toContain('Forsyth (Cyber)')
  expect(tree).toContain('EarthBound (SNES)')
  expect(tree).toContain('Donkey Kong Country (SNES)')
})

test('starts on the Forsyth theme', async () => {
  await renderApp()
  await openMenu()
  expect(themeOption('Forsyth (Cyber)').props.accessibilityState.selected).toBe(true)
  expect(themeOption('EarthBound (SNES)').props.accessibilityState.selected).toBe(false)
  expect(themeOption('Donkey Kong Country (SNES)').props.accessibilityState.selected).toBe(false)
})

test('saves EarthBound when that theme is chosen', async () => {
  await renderApp()
  await openMenu()
  await ReactTestRenderer.act(async () => {
    themeOption('EarthBound (SNES)').props.onPress()
  })
  await flushUi()
  expect(themeOption('EarthBound (SNES)').props.accessibilityState.selected).toBe(true)
  expect(nativeMocks().writeText).toHaveBeenCalledWith(
    'library.json',
    expect.stringContaining('"theme":"earthbound"')
  )
})

test('loads a saved EarthBound theme on launch', async () => {
  nativeMocks().readText.mockImplementation(async () => JSON.stringify({ theme: 'earthbound' }))
  await renderApp()
  await openMenu()
  expect(themeOption('EarthBound (SNES)').props.accessibilityState.selected).toBe(true)
  expect(themeOption('Forsyth (Cyber)').props.accessibilityState.selected).toBe(false)
})

test('falls back to Forsyth when the saved theme is not valid', async () => {
  nativeMocks().readText.mockImplementation(async () => JSON.stringify({ theme: 'neon' }))
  await renderApp()
  await openMenu()
  expect(themeOption('Forsyth (Cyber)').props.accessibilityState.selected).toBe(true)
})

test('keeps Phone tracks visible after the theme changes', async () => {
  nativeMocks().readText.mockImplementation(async () => JSON.stringify(pairedLibrary))
  await renderApp()
  await ReactTestRenderer.act(async () => {
    pressTab('Phone')
  })
  await flushUi()
  expect(treeText()).toContain('Snowman')
  expect(refreshControl('Refresh Phone')).toBeTruthy()
  await openMenu()
  await ReactTestRenderer.act(async () => {
    themeOption('EarthBound (SNES)').props.onPress()
  })
  await flushUi()
  await ReactTestRenderer.act(async () => {
    pressTab('Phone')
  })
  await flushUi()
  expect(treeText()).toContain('Snowman')
  expect(treeText()).toContain('Local Song')
  expect(refreshControl('Refresh Phone').type).toBe(RefreshControl)
})

const pairedDebugLibrary = {
  ...pairedLibrary,
  saveDebugReports: true
}

function emitAppState(next: string) {
  const listeners: Array<(state: string) => void> = []
  const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation((event, handler) => {
    if (event === 'change') listeners.push(handler as (state: string) => void)
    return { remove: jest.fn() }
  })
  AppState.currentState = next as typeof AppState.currentState
  return {
    attach() {
      return listeners
    },
    restore() {
      spy.mockRestore()
    },
    send(state: string) {
      AppState.currentState = state as typeof AppState.currentState
      for (const listener of listeners) listener(state)
    }
  }
}

async function openPhoneAndSync() {
  await ReactTestRenderer.act(async () => {
    pressTab('Phone')
  })
  await flushUi()
  await ReactTestRenderer.act(async () => {
    renderer!.root.find((node) => node.props?.accessibilityLabel === 'Sync all tracks').props.onPress()
  })
  await flushUi()
}

function savedReports(): string[] {
  return nativeMocks().saveTextFile.mock.calls.map((call) => String(call[1]))
}

test('saves a Sync all start report when debug reports are on', async () => {
  nativeMocks().readText.mockImplementation(async () => JSON.stringify(pairedDebugLibrary))
  await renderApp()
  await openPhoneAndSync()
  expect(savedReports().some((text) => text.includes('event: start'))).toBe(true)
  expect(savedReports().some((text) => text.includes('Sync all debug'))).toBe(true)
  expect(savedReports().some((text) => text.includes('beginBackgroundWork: started'))).toBe(true)
  expect(savedReports().some((text) => text.includes('TEMP DIAG'))).toBe(false)
  expect(nativeMocks().beginBackgroundWork).toHaveBeenCalled()
  expect(nativeMocks().endBackgroundWork).toHaveBeenCalled()
  expect(sendPhoneReport).toHaveBeenCalled()
})

test('iOS Sync all records beginBackgroundWork started when the native hold exists', async () => {
  expect(Platform.OS).toBe('ios')
  nativeMocks().readText.mockImplementation(async () => JSON.stringify(pairedDebugLibrary))
  await renderApp()
  await openPhoneAndSync()
  const start = savedReports().find((text) => text.includes('event: start'))
  expect(start).toContain('platform: ios')
  expect(start).toContain('beginBackgroundWork: started')
  expect(start).not.toContain('beginBackgroundWork: unavailable')
  expect(nativeMocks().beginBackgroundWork).toHaveBeenCalled()
})

test('does not save a Sync all report when debug reports are off', async () => {
  nativeMocks().readText.mockImplementation(async () => JSON.stringify(pairedLibrary))
  await renderApp()
  await openPhoneAndSync()
  expect(nativeMocks().saveTextFile).not.toHaveBeenCalled()
  expect(sendPhoneReport).not.toHaveBeenCalled()
})

test('saves a Sync all upload error report', async () => {
  nativeMocks().readText.mockImplementation(async () => JSON.stringify(pairedDebugLibrary))
  ;(uploadTrack as jest.Mock).mockRejectedValue(new Error('offline'))
  await renderApp()
  await openPhoneAndSync()
  expect(savedReports().some((text) => text.includes('event: upload-error'))).toBe(true)
  expect(savedReports().some((text) => text.includes('error: offline'))).toBe(true)
  expect(savedReports().some((text) => text.includes('local-1:failed:offline'))).toBe(true)
})

test('saves one Sync all bundle report for the window', async () => {
  nativeMocks().readText.mockImplementation(async () => JSON.stringify(pairedDebugLibrary))
  await renderApp()
  await openPhoneAndSync()
  const bundle = savedReports().find((text) => text.includes('event: bundle'))
  expect(bundle).toBeDefined()
  expect(bundle).toContain('event: start')
  expect(bundle).toContain('event: end')
})

test('holds background work around Sync all', async () => {
  nativeMocks().readText.mockImplementation(async () =>
    JSON.stringify({ ...pairedLibrary, autoSync: false })
  )
  const steps: string[] = []
  nativeMocks().beginBackgroundWork.mockImplementation(async () => {
    steps.push('begin')
    return true
  })
  nativeMocks().endBackgroundWork.mockImplementation(async () => {
    steps.push('end')
    return true
  })
  ;(uploadTrack as jest.Mock).mockImplementation(async () => {
    steps.push('upload')
  })
  await renderApp()
  await openPhoneAndSync()
  expect(steps[0]).toBe('begin')
  expect(steps).toContain('upload')
  expect(steps[steps.length - 1]).toBe('end')
})

test('holds background work around an Auto-sync retry', async () => {
  nativeMocks().readText.mockImplementation(async () => JSON.stringify(pairedLibrary))
  ;(uploadTrack as jest.Mock).mockRejectedValueOnce(new Error('offline'))
  await renderApp()
  nativeMocks().beginBackgroundWork.mockClear()
  nativeMocks().endBackgroundWork.mockClear()
  const steps: string[] = []
  nativeMocks().beginBackgroundWork.mockImplementation(async () => {
    steps.push('begin')
    return true
  })
  nativeMocks().endBackgroundWork.mockImplementation(async () => {
    steps.push('end')
    return true
  })
  ;(uploadTrack as jest.Mock).mockImplementation(async () => {
    steps.push('upload')
  })
  await ReactTestRenderer.act(async () => {
    pressTab('Phone')
  })
  await flushUi()
  await pullRefresh('Refresh Phone')
  expect(steps).toEqual(['begin', 'upload', 'end'])
})

test('releases background work when Sync all fails', async () => {
  nativeMocks().readText.mockImplementation(async () =>
    JSON.stringify({ ...pairedLibrary, autoSync: false })
  )
  ;(uploadTrack as jest.Mock).mockRejectedValue(new Error('offline'))
  await renderApp()
  await openPhoneAndSync()
  expect(nativeMocks().beginBackgroundWork).toHaveBeenCalled()
  expect(nativeMocks().endBackgroundWork).toHaveBeenCalled()
})

test('resumes Auto-sync when the app opens', async () => {
  nativeMocks().readText.mockImplementation(async () => JSON.stringify(pairedLibrary))
  await renderApp()
  expect(uploadTrack).toHaveBeenCalledWith(
    expect.objectContaining({ trackId: 'local-1' }),
    expect.objectContaining({ token: 'secret' })
  )
  expect(uploadTrack).not.toHaveBeenCalledWith(
    expect.objectContaining({ trackId: 'keep-local' }),
    expect.anything()
  )
  expect(nativeMocks().beginBackgroundWork).toHaveBeenCalled()
  expect(nativeMocks().endBackgroundWork).toHaveBeenCalled()
})

test('saves a foreground snapshot with app state and failed-track errors', async () => {
  const appState = emitAppState('background')
  nativeMocks().readText.mockImplementation(async () =>
    JSON.stringify({ ...pairedDebugLibrary, autoSync: false })
  )
  await renderApp()
  await ReactTestRenderer.act(async () => {
    appState.send('active')
  })
  await flushUi()
  const foreground = savedReports().find((text) => text.includes('event: foreground'))
  expect(foreground).toBeDefined()
  expect(foreground).toContain('appState: active')
  expect(foreground).toContain('failedErrors: local-1:offline')
  expect(foreground).toContain('local-1:failed:offline')
  appState.restore()
})

test('saves an AppState report when Sync all is backgrounded', async () => {
  const appState = emitAppState('active')
  nativeMocks().readText.mockImplementation(async () =>
    JSON.stringify({ ...pairedDebugLibrary, autoSync: false })
  )
  let finishUpload: (() => void) | undefined
  ;(uploadTrack as jest.Mock).mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        finishUpload = resolve
      })
  )
  await renderApp()
  await ReactTestRenderer.act(async () => {
    pressTab('Phone')
  })
  await flushUi()
  await ReactTestRenderer.act(async () => {
    renderer!.root.find((node) => node.props?.accessibilityLabel === 'Sync all tracks').props.onPress()
  })
  await flushUi()
  await ReactTestRenderer.act(async () => {
    appState.send('background')
  })
  await flushUi()
  expect(savedReports().some((text) => text.includes('event: app-state'))).toBe(true)
  expect(savedReports().some((text) => text.includes('appState: background'))).toBe(true)
  expect(savedReports().some((text) => text.includes('syncing: yes'))).toBe(true)
  await ReactTestRenderer.act(async () => {
    finishUpload?.()
  })
  await flushUi()
  appState.restore()
})

test('resumes Auto-sync when the app returns to the foreground', async () => {
  const appState = emitAppState('background')
  nativeMocks().readText.mockImplementation(async () => JSON.stringify(pairedLibrary))
  ;(uploadTrack as jest.Mock).mockRejectedValueOnce(new Error('offline'))
  await renderApp()
  ;(uploadTrack as jest.Mock).mockClear()
  nativeMocks().beginBackgroundWork.mockClear()
  nativeMocks().endBackgroundWork.mockClear()
  await ReactTestRenderer.act(async () => {
    appState.send('active')
  })
  await flushUi()
  expect(uploadTrack).toHaveBeenCalledWith(
    expect.objectContaining({ trackId: 'local-1' }),
    expect.objectContaining({ token: 'secret' })
  )
  expect(nativeMocks().beginBackgroundWork).toHaveBeenCalled()
  expect(nativeMocks().endBackgroundWork).toHaveBeenCalled()
  appState.restore()
})
