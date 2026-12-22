import type { TrackSource } from './types'

/** JSON the phone and the home server share. Keep this file free of Node APIs. */

export const SYNC_API_PREFIX = '/api/v1'

export interface PairRequest {
  code: string
  name: string
}

export interface PairResponse {
  token: string
  deviceId: string
  name: string
  /** Private Wi-Fi addresses for this computer. */
  lan: string[]
  /** Tailscale HTTPS address. Null when Serve is down. */
  remote: string | null
}

export interface HealthResponse {
  ok: true
  name: 'pk-tunez'
  version: string
  tracks: number
  /** Private Wi-Fi addresses for this computer. */
  lan: string[]
  /** Tailscale HTTPS address. Null when Serve is down. */
  remote: string | null
}

export interface LibraryTrack {
  trackId: string
  title: string
  artist: string
  url: string
  source: TrackSource
  sizeBytes: number
  ts: number
  /** Folder under the download directory. Empty when the file is in the root. */
  folder?: string
}

export interface LibraryFolder {
  name: string
  path: string
  trackCount: number
}

export interface LibraryPage {
  tracks: LibraryTrack[]
  folders: LibraryFolder[]
  nextCursor: number | null
  total: number
}

export interface PhoneMixTrack {
  trackId: string
  title: string
  artist: string
}

export interface PhoneMix {
  id: string
  name: string
  tracks: PhoneMixTrack[]
}

export interface PhoneMixLibrary {
  activeMixId: string
  mixes: PhoneMix[]
}

export interface UploadResult {
  synced: true
  duplicate: boolean
  track: LibraryTrack
}

export interface ResolvedStream {
  id: string
  title: string
  artist: string
  webpageUrl: string
  ext: string
  duration: number | null
  streamUrl: string
  httpHeaders: Record<string, string>
}

export interface ResolveResponse {
  items: ResolvedStream[]
}

export type ServerJobStatus = 'running' | 'done' | 'error'

export interface ServerJobView {
  id: string
  url: string
  status: ServerJobStatus
  message: string
  startedAt: number
  endedAt?: number
  /** Library ids written by this job. The phone uses them to pull the audio. */
  trackIds?: string[]
}

export interface JobListResponse {
  jobs: ServerJobView[]
}

export interface ApiError {
  error: string
}

/** What a pairing QR code contains. `tunnel` is the Tailscale HTTPS address. */
export interface PairingPayload {
  v: 1
  lan: string | null
  /** Tailscale HTTPS address, or null when Serve is down. */
  tunnel: string | null
  port: number
  code: string
}

export interface ServerStatus {
  running: boolean
  port: number
  lanUrls: string[]
  /** Tailscale HTTPS address. Null when Serve is down. */
  tailscaleUrl: string | null
  tailscaleError: string | null
  error: string | null
  devices: Array<{ id: string; name: string; createdAt: number }>
}

export interface PairingTicket {
  code: string
  expiresAt: number
  payload: PairingPayload
  qrDataUrl: string
}
