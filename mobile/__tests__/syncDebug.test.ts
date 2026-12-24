import {
  SYNC_DEBUG_MARK,
  failedTrackErrors,
  formatTrackStates,
  syncDebugAppState,
  syncDebugBundle,
  syncDebugEnd,
  syncDebugFailure,
  syncDebugForeground,
  syncDebugStart,
  syncDebugUpload,
  syncDebugUploadError
} from '../src/syncDebug'
import type { PhoneTrack } from '../../src/shared/syncQueue'

const track: PhoneTrack = {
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
}

const synced: PhoneTrack = {
  ...track,
  trackId: 'local-2',
  syncState: 'synced',
  error: undefined
}

test('start report names Sync all and the background hold', () => {
  const text = syncDebugStart({
    pending: 2,
    platform: 'android',
    appState: 'active',
    backgroundWork: 'started'
  })
  expect(text).toContain(SYNC_DEBUG_MARK)
  expect(text).toContain('event: start')
  expect(text).toContain('pending: 2')
  expect(text).toContain('beginBackgroundWork: started')
  expect(text).not.toContain('TEMP DIAG')
})

test('upload and error reports keep the track and app state', () => {
  expect(
    syncDebugUpload({
      index: 1,
      total: 2,
      title: 'Snowman',
      trackId: 'local-1',
      appState: 'background'
    })
  ).toContain('appState: background')
  expect(
    syncDebugUploadError({
      title: 'Snowman',
      trackId: 'local-1',
      error: 'offline',
      appState: 'background'
    })
  ).toContain('error: offline')
})

test('track states append the error for a failed track', () => {
  expect(formatTrackStates([track, synced])).toBe('local-1:failed:offline, local-2:synced')
  expect(failedTrackErrors([track, synced])).toBe('failedErrors: local-1:offline')
  expect(failedTrackErrors([synced])).toBe('failedErrors: none')
})

test('app-state, end, failure, and foreground reports list track states', () => {
  expect(syncDebugAppState({ next: 'background', syncing: true, tracks: [track] })).toContain('syncing: yes')
  expect(syncDebugAppState({ next: 'background', syncing: true, tracks: [track] })).toContain(
    'local-1:failed:offline'
  )
  expect(syncDebugEnd({ synced: 0, failed: 1, appState: 'active', tracks: [track] })).toContain('failed: 1')
  expect(syncDebugEnd({ synced: 0, failed: 1, appState: 'active', tracks: [track] })).toContain(
    'local-1:failed:offline'
  )
  expect(syncDebugFailure({ error: 'Sync failed.', appState: 'active' })).toContain('event: failure')
  const foreground = syncDebugForeground({ appState: 'active', tracks: [track] })
  expect(foreground).toContain('event: foreground')
  expect(foreground).toContain('appState: active')
  expect(foreground).toContain('failedErrors: local-1:offline')
  expect(foreground).toContain('local-1:failed:offline')
})

test('bundle report joins every Sync all window event', () => {
  const start = syncDebugStart({
    pending: 1,
    platform: 'android',
    appState: 'active',
    backgroundWork: 'started'
  })
  const end = syncDebugEnd({ synced: 1, failed: 0, appState: 'active', tracks: [synced] })
  const bundle = syncDebugBundle([start, end])
  expect(bundle).toContain('event: bundle')
  expect(bundle).toContain('reports: 2')
  expect(bundle).toContain('event: start')
  expect(bundle).toContain('event: end')
})
