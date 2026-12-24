/**
 * Sync all debug reports.
 * The phone saves these when Save debug reports is on.
 */

import type { PhoneTrack } from '../../src/shared/syncQueue'

export const SYNC_DEBUG_MARK = 'Sync all debug'

export function formatTrackStates(tracks: PhoneTrack[]): string {
  if (tracks.length === 0) return 'tracks: none'
  return tracks
    .map((track) => {
      const base = `${track.trackId}:${track.syncState}`
      if (track.syncState === 'failed' && track.error) return `${base}:${track.error}`
      return base
    })
    .join(', ')
}

export function failedTrackErrors(tracks: PhoneTrack[]): string {
  const failed = tracks.filter((track) => track.syncState === 'failed' && track.error)
  if (failed.length === 0) return 'failedErrors: none'
  return `failedErrors: ${failed.map((track) => `${track.trackId}:${track.error}`).join(', ')}`
}

export function syncDebugStart(input: {
  pending: number
  platform: string
  appState: string
  backgroundWork: 'started' | 'failed' | 'unavailable'
}): string {
  return [
    SYNC_DEBUG_MARK,
    'event: start',
    `pending: ${input.pending}`,
    `platform: ${input.platform}`,
    `appState: ${input.appState}`,
    `beginBackgroundWork: ${input.backgroundWork}`
  ].join('\n')
}

export function syncDebugUpload(input: {
  index: number
  total: number
  title: string
  trackId: string
  appState: string
}): string {
  return [
    SYNC_DEBUG_MARK,
    'event: upload',
    `track: ${input.index} of ${input.total}`,
    `title: ${input.title}`,
    `trackId: ${input.trackId}`,
    `appState: ${input.appState}`
  ].join('\n')
}

export function syncDebugUploadError(input: {
  title: string
  trackId: string
  error: string
  appState: string
}): string {
  return [
    SYNC_DEBUG_MARK,
    'event: upload-error',
    `title: ${input.title}`,
    `trackId: ${input.trackId}`,
    `error: ${input.error}`,
    `appState: ${input.appState}`
  ].join('\n')
}

export function syncDebugAppState(input: {
  next: string
  syncing: boolean
  tracks: PhoneTrack[]
}): string {
  return [
    SYNC_DEBUG_MARK,
    'event: app-state',
    `appState: ${input.next}`,
    `syncing: ${input.syncing ? 'yes' : 'no'}`,
    formatTrackStates(input.tracks)
  ].join('\n')
}

export function syncDebugEnd(input: {
  synced: number
  failed: number
  appState: string
  tracks: PhoneTrack[]
}): string {
  return [
    SYNC_DEBUG_MARK,
    'event: end',
    `synced: ${input.synced}`,
    `failed: ${input.failed}`,
    `appState: ${input.appState}`,
    formatTrackStates(input.tracks)
  ].join('\n')
}

export function syncDebugFailure(input: { error: string; appState: string }): string {
  return [SYNC_DEBUG_MARK, 'event: failure', `error: ${input.error}`, `appState: ${input.appState}`].join('\n')
}

export function syncDebugForeground(input: { appState: string; tracks: PhoneTrack[] }): string {
  return [
    SYNC_DEBUG_MARK,
    'event: foreground',
    `appState: ${input.appState}`,
    failedTrackErrors(input.tracks),
    formatTrackStates(input.tracks)
  ].join('\n')
}

export function syncDebugBundle(reports: string[]): string {
  return [SYNC_DEBUG_MARK, 'event: bundle', `reports: ${reports.length}`, '', reports.join('\n\n')].join('\n')
}
