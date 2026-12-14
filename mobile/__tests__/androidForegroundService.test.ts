/// <reference types="node" />
import { readFileSync } from 'fs'
import { join } from 'path'

const manifest = readFileSync(join(__dirname, '../android/app/src/main/AndroidManifest.xml'), 'utf8')
const service = readFileSync(
  join(__dirname, '../android/app/src/main/java/com/pktunez/mobile/PkDownloadService.kt'),
  'utf8'
)
const moduleSource = readFileSync(
  join(__dirname, '../android/app/src/main/java/com/pktunez/mobile/PkDownloadModule.kt'),
  'utf8'
)
const gradle = readFileSync(join(__dirname, '../android/build.gradle'), 'utf8')

test('declares the dataSync foreground service and its permissions', () => {
  expect(manifest).toContain('android.permission.FOREGROUND_SERVICE')
  expect(manifest).toContain('android.permission.FOREGROUND_SERVICE_DATA_SYNC')
  expect(manifest).toContain('android.permission.POST_NOTIFICATIONS')
  expect(manifest).toContain('android.permission.WAKE_LOCK')
  expect(manifest).toContain('android:name=".PkDownloadService"')
  expect(manifest).toContain('android:foregroundServiceType="dataSync"')
})

test('the download service shows a notification and holds a partial wake lock', () => {
  expect(service).toContain('PARTIAL_WAKE_LOCK')
  expect(service).toContain('startForeground')
  expect(service).toContain('FOREGROUND_SERVICE_TYPE_DATA_SYNC')
  expect(service).toContain('fun begin(')
  expect(moduleSource).toContain('fun beginBackgroundWork')
  expect(moduleSource).toContain('fun endBackgroundWork')
})

test('keeps the Android target SDK at 36', () => {
  expect(gradle).toMatch(/targetSdkVersion\s*=\s*36/)
})
