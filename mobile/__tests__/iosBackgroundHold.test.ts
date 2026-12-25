/// <reference types="node" />
import { readFileSync } from 'fs'
import { join } from 'path'
import { syncDebugStart } from '../src/syncDebug'

const swift = readFileSync(join(__dirname, '../ios/PKTunez/PkDownload.swift'), 'utf8')
const bridge = readFileSync(join(__dirname, '../ios/PKTunez/PkDownload.m'), 'utf8')
const appDelegate = readFileSync(join(__dirname, '../ios/PKTunez/AppDelegate.swift'), 'utf8')
const plist = readFileSync(join(__dirname, '../ios/PKTunez/Info.plist'), 'utf8')
const nativeTs = readFileSync(join(__dirname, '../src/native.ts'), 'utf8')
const session = readFileSync(join(__dirname, '../src/usePhoneSession.tsx'), 'utf8')

test('iOS wraps beginBackgroundTask for the JS hold window', () => {
  expect(swift).toContain('func beginBackgroundWork')
  expect(swift).toContain('func endBackgroundWork')
  expect(swift).toContain('beginBackgroundTask')
  expect(swift).toContain('endBackgroundTask')
  expect(bridge).toContain('beginBackgroundWork:')
  expect(bridge).toContain('endBackgroundWork:')
})

test('iOS file transfers use a background URLSession with a fixed identifier', () => {
  expect(swift).toContain('URLSessionConfiguration.background(withIdentifier:')
  expect(swift).toContain('com.pktunez.mobile.transfers')
  expect(swift).toContain('sessionSendsLaunchEvents = true')
  expect(swift).toContain('isDiscretionary = false')
  expect(swift).toContain('downloadTask(with: request)')
  expect(swift).toContain('uploadTask(with: request, fromFile:')
  expect(swift).not.toContain('URLSession.shared')
  expect(appDelegate).toContain('handleEventsForBackgroundURLSession')
  expect(appDelegate).toContain('PkBackgroundTransfers.shared.handleEvents')
  expect(appDelegate).toContain('PkBackgroundTransfers.shared.prepare()')
})

test('iOS hold does not use audio or remote-notification background modes', () => {
  expect(plist).not.toContain('UIBackgroundModes')
  expect(plist).not.toContain('remote-notification')
  expect(plist).not.toContain('<string>audio</string>')
})

test('shared JS starts the native hold when the iOS methods exist', () => {
  expect(nativeTs).toContain('beginBackgroundWork?(): Promise<boolean>')
  expect(session).toContain('if (!native?.beginBackgroundWork)')
  expect(session).toContain("status: 'unavailable'")
  expect(session).toContain("status: held ? 'started' : 'failed'")
  const report = syncDebugStart({
    pending: 1,
    platform: 'ios',
    appState: 'active',
    backgroundWork: 'started'
  })
  expect(report).toContain('platform: ios')
  expect(report).toContain('beginBackgroundWork: started')
  expect(report).not.toContain('beginBackgroundWork: unavailable')
})
