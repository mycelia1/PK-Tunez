/// <reference types="node" />
import { readFileSync } from 'fs'
import { join } from 'path'

const service = readFileSync(
  join(__dirname, '../android/app/src/main/java/com/pktunez/mobile/PkDownloadService.kt'),
  'utf8'
)
const moduleSource = readFileSync(
  join(__dirname, '../android/app/src/main/java/com/pktunez/mobile/PkDownloadModule.kt'),
  'utf8'
)
const swift = readFileSync(join(__dirname, '../ios/PKTunez/PkDownload.swift'), 'utf8')
const bridge = readFileSync(join(__dirname, '../ios/PKTunez/PkDownload.m'), 'utf8')
const appDelegate = readFileSync(join(__dirname, '../ios/PKTunez/AppDelegate.swift'), 'utf8')
const plist = readFileSync(join(__dirname, '../ios/PKTunez/Info.plist'), 'utf8')

test('the Android progress notice stays, and the finished notice uses another id', () => {
  expect(service).toContain('startForeground')
  expect(service).toContain('CHANNEL_ID = "pk_download"')
  expect(service).toContain('NOTIFICATION_ID = 4101')
  expect(service).toContain('CHANNEL_ID = "pk_ready"')
  expect(service).toContain('NOTIFICATION_ID = 4102')
  expect(moduleSource).toContain('fun notifyReady')
  expect(moduleSource).toContain('ReadyNotice.show')
  expect(service).toContain('IMPORTANCE_FOREGROUND')
})

test('iOS posts a local notice without a push service', () => {
  expect(swift).toContain('import UserNotifications')
  expect(swift).toContain('UNUserNotificationCenter.current()')
  expect(swift).toContain('identifier: "pk-ready"')
  expect(bridge).toContain('notifyReady:')
  expect(appDelegate).toContain('UNUserNotificationCenter.current().delegate = self')
  expect(appDelegate).toContain('completionHandler([])')
  expect(swift).not.toContain('Firebase')
  expect(swift).not.toContain('Expo')
  expect(plist).not.toContain('remote-notification')
})
