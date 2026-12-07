import React from 'react'
import ReactTestRenderer from 'react-test-renderer'
import App from '../App'
import { downloadToPhone } from '../src/engine'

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
  pairWithServer: jest.fn(async () => 'token'),
  pullFromServer: jest.fn(async () => {
    throw new Error('not used')
  }),
  fetchLibrary: jest.fn(async () => ({ tracks: [], folders: [], nextCursor: null })),
  fetchMixes: jest.fn(async () => ({ mixes: [], activeMixId: '' })),
  createServerMix: jest.fn(async () => ({ mixes: [], activeMixId: '' })),
  deleteServerMix: jest.fn(async () => ({ mixes: [], activeMixId: '' })),
  saveServerMix: jest.fn(async () => ({ id: 'mix', name: 'Mix', tracks: [] })),
  randomServerTrack: jest.fn(async () => {
    throw new Error('not used')
  }),
  uploadTrack: jest.fn(async () => undefined),
  sendPhoneReport: jest.fn(async () => undefined)
}))

jest.mock('../src/native', () => ({
  pkNative: () => ({
    musicDir: async () => '/music',
    consumeShare: async () => null,
    readText: async () => '',
    writeText: async () => true,
    downloadToFile: async () => '/music/song.m4a',
    uploadFile: async () => ({ status: 200, body: '{"duplicate":false}' })
  })
}))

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

test('shows the phone library title and the menu button', async () => {
  await renderApp()
  const tree = JSON.stringify(renderer!.toJSON())
  expect(tree).toContain('PK-Tunez')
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

test('opens Pair, Auto-sync, and About from the menu', async () => {
  await renderApp()
  const menu = renderer!.root.find((node) => node.props?.accessibilityLabel === 'Open menu')
  await ReactTestRenderer.act(async () => {
    menu.props.onPress()
  })
  const tree = JSON.stringify(renderer!.toJSON())
  expect(tree).toContain('Pair')
  expect(tree).toContain('Auto-sync')
  expect(tree).toContain('About')
  const pair = renderer!.root.find((node) => node.props?.accessibilityLabel === 'Pair')
  await ReactTestRenderer.act(async () => {
    pair.props.onPress()
  })
  expect(JSON.stringify(renderer!.toJSON())).toContain('Home server address from the PSI menu.')
  expect(tabLabels()).not.toContain('Pair')
})

test('keeps save debug report disabled until a download error exists', async () => {
  await renderApp()
  const menu = renderer!.root.find((node) => node.props?.accessibilityLabel === 'Open menu')
  await ReactTestRenderer.act(async () => {
    menu.props.onPress()
  })
  const blocked = renderer!.root.find((node) => node.props?.accessibilityLabel === 'Save debug report')
  expect(blocked.props.accessibilityState.disabled).toBe(true)
  ;(downloadToPhone as unknown as jest.Mock).mockRejectedValueOnce(new Error('offline'))
  await ReactTestRenderer.act(async () => {
    renderer!.root.findByProps({ placeholder: 'YouTube or SoundCloud link' }).props.onChangeText('https://soundcloud.com/a/b')
  })
  await ReactTestRenderer.act(async () => {
    renderer!.root.findByProps({ accessibilityLabel: 'Download' }).props.onPress()
  })
  const ready = renderer!.root.find((node) => node.props?.accessibilityLabel === 'Save debug report')
  expect(ready.props.accessibilityState.disabled).toBe(false)
})
