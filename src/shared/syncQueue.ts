/**
 * Phone sync state. Grey means the file is only on the phone.
 * Green means the home server has a copy and a normal history row.
 */

export type SyncState = 'local' | 'queued' | 'syncing' | 'synced' | 'failed'

export type SyncIcon = 'grey' | 'green'

export interface PhoneTrack {
  trackId: string
  title: string
  artist: string
  url: string
  source: 'youtube' | 'soundcloud' | 'local'
  fileName: string
  filePath: string
  sizeBytes: number
  syncState: SyncState
  error?: string
  addedAt: number
}

export function syncIcon(state: SyncState): SyncIcon {
  return state === 'synced' ? 'green' : 'grey'
}

/** A finished download. Auto-sync queues the upload. Otherwise the track stays local. */
export function trackAfterDownload(track: PhoneTrack, autoSync: boolean): PhoneTrack {
  return {
    ...track,
    syncState: autoSync ? 'queued' : 'local',
    error: undefined
  }
}

export function queueTrack(tracks: PhoneTrack[], trackId: string): PhoneTrack[] {
  return tracks.map((track) =>
    track.trackId === trackId && track.syncState !== 'synced'
      ? { ...track, syncState: 'queued', error: undefined }
      : track
  )
}

export function nextQueued(tracks: PhoneTrack[]): PhoneTrack | null {
  return tracks.find((track) => track.syncState === 'queued') ?? null
}

export function markSyncing(tracks: PhoneTrack[], trackId: string): PhoneTrack[] {
  return tracks.map((track) =>
    track.trackId === trackId ? { ...track, syncState: 'syncing', error: undefined } : track
  )
}

export function markSynced(tracks: PhoneTrack[], trackId: string): PhoneTrack[] {
  return tracks.map((track) =>
    track.trackId === trackId ? { ...track, syncState: 'synced', error: undefined } : track
  )
}

export function markFailed(tracks: PhoneTrack[], trackId: string, error: string): PhoneTrack[] {
  return tracks.map((track) =>
    track.trackId === trackId ? { ...track, syncState: 'failed', error } : track
  )
}

async function uploadMatching(
  tracks: PhoneTrack[],
  match: (track: PhoneTrack) => boolean,
  upload: (track: PhoneTrack) => Promise<void>,
  onUpdate?: (tracks: PhoneTrack[]) => void | Promise<void>
): Promise<{ tracks: PhoneTrack[]; synced: number; failed: number }> {
  const pending = tracks.filter(match)
  let current = tracks
  let synced = 0
  let failed = 0
  for (const track of pending) {
    current = markSyncing(current, track.trackId)
    try {
      await upload(track)
      current = markSynced(current, track.trackId)
      synced += 1
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Upload failed.'
      current = markFailed(current, track.trackId, message)
      failed += 1
    }
    await onUpdate?.(current)
  }
  return { tracks: current, synced, failed }
}

/** Upload every track the home server does not have yet. One failure does not stop the rest. */
export async function syncAllTracks(
  tracks: PhoneTrack[],
  upload: (track: PhoneTrack) => Promise<void>,
  onUpdate?: (tracks: PhoneTrack[]) => void | Promise<void>
): Promise<{ tracks: PhoneTrack[]; synced: number; failed: number }> {
  return uploadMatching(tracks, (track) => track.syncState !== 'synced', upload, onUpdate)
}

/** Upload tracks that Auto-sync already queued. A local track stays local. */
export async function syncQueuedTracks(
  tracks: PhoneTrack[],
  upload: (track: PhoneTrack) => Promise<void>,
  onUpdate?: (tracks: PhoneTrack[]) => void | Promise<void>
): Promise<{ tracks: PhoneTrack[]; synced: number; failed: number }> {
  return uploadMatching(tracks, (track) => track.syncState === 'queued', upload, onUpdate)
}

/**
 * Network came back. Failed and still-queued tracks upload again.
 * A track the user left as local stays local.
 */
export function requeueAfterReconnect(tracks: PhoneTrack[], autoSync: boolean): PhoneTrack[] {
  if (!autoSync) return tracks
  return tracks.map((track) =>
    track.syncState === 'failed' || track.syncState === 'syncing'
      ? { ...track, syncState: 'queued', error: undefined }
      : track
  )
}
