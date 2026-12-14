import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import type { AppSettings, HistoryEntry, UiTheme } from '../shared/types'

function normalizeTheme(value: unknown): UiTheme {
  return value === 'dk64' ? 'dk64' : 'earthbound'
}

const DEFAULT_SETTINGS: AppSettings = {
  clientId: '',
  authToken: '',
  downloadDir: join(app.getPath('music'), 'pk-tunez'),
  archivePath: join(app.getPath('userData'), 'download-archive.txt'),
  theme: 'earthbound',
  soundEnabled: true,
  limitTrackLength: true,
  maxTrackLengthMinutes: 60,
  impersonationTipShown: false,
  tutorialCompleted: false,
  chunkSize: 25,
  chunkCooldownSeconds: 120,
  maxThrottleRetries: 5,
  sleepIntervalSeconds: 3,
  maxSleepIntervalSeconds: 8,
  sleepRequestsSeconds: 1.5,
  limitRate: '',
  impersonateTarget: '',
  youtubeCookiesFromBrowser: false,
  youtubeCookiesBrowser: 'firefox',
  youtubePlayerClient: '',
  logsEnabled: false,
  serverEnabled: true,
  serverPort: 47321
}

function omitTunnelFields(value: object): void {
  const record = value as Record<string, unknown>
  delete record.tunnelEnabled
  delete record.tunnelToken
  delete record.tunnelHostname
}

function clampPort(value: unknown): number {
  const port = typeof value === 'number' ? value : Number(value)
  if (!Number.isInteger(port) || port < 1 || port > 65535) return DEFAULT_SETTINGS.serverPort
  return port
}

function settingsPath(): string {
  return join(app.getPath('userData'), 'settings.json')
}

export function historyFilePath(): string {
  return join(app.getPath('userData'), 'history.json')
}

function ensureDir(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
}

export function loadSettings(): AppSettings {
  const path = settingsPath()
  if (!existsSync(path)) {
    ensureDir(DEFAULT_SETTINGS.downloadDir)
    writeFileSync(path, JSON.stringify(DEFAULT_SETTINGS, null, 2), 'utf8')
    return { ...DEFAULT_SETTINGS }
  }

  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8')) as Partial<AppSettings> & {
      youtubeCookiesHintShown?: boolean
      tunnelEnabled?: unknown
      tunnelToken?: unknown
      tunnelHostname?: unknown
    }
    delete parsed.youtubeCookiesHintShown
    const hadTunnel =
      Object.prototype.hasOwnProperty.call(parsed, 'tunnelEnabled') ||
      Object.prototype.hasOwnProperty.call(parsed, 'tunnelToken') ||
      Object.prototype.hasOwnProperty.call(parsed, 'tunnelHostname')
    omitTunnelFields(parsed)
    const hadTutorialFlag = Object.prototype.hasOwnProperty.call(parsed, 'tutorialCompleted')
    const merged = { ...DEFAULT_SETTINGS, ...parsed }
    merged.theme = normalizeTheme(merged.theme)
    merged.serverPort = clampPort(merged.serverPort)
    merged.serverEnabled = merged.serverEnabled !== false
    // Existing installs from before the tutorial feature should not be forced through it.
    if (!hadTutorialFlag) {
      merged.tutorialCompleted = true
    }
    if (hadTunnel) {
      writeFileSync(path, JSON.stringify(merged, null, 2), 'utf8')
    }
    return merged
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(partial: Partial<AppSettings>): AppSettings {
  const current = loadSettings()
  const next = { ...current, ...partial } as AppSettings & { youtubeCookiesHintShown?: boolean }
  delete next.youtubeCookiesHintShown
  next.theme = normalizeTheme(next.theme)
  next.serverPort = clampPort(next.serverPort)
  next.serverEnabled = next.serverEnabled !== false
  omitTunnelFields(next)
  ensureDir(next.downloadDir)
  ensureDir(join(next.archivePath, '..'))
  writeFileSync(settingsPath(), JSON.stringify(next, null, 2), 'utf8')
  return next
}

export function loadHistory(): HistoryEntry[] {
  const path = historyFilePath()
  if (!existsSync(path)) {
    return []
  }

  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8')) as HistoryEntry[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/** Max history entries kept in history.json. Oldest are dropped past this. */
const MAX_HISTORY_ENTRIES = 20000

export function appendHistory(entry: HistoryEntry): HistoryEntry[] {
  const history = loadHistory()
  const existingIndex = history.findIndex((item) => item.trackId === entry.trackId)
  if (existingIndex >= 0) {
    history[existingIndex] = entry
  } else {
    history.unshift(entry)
  }
  writeFileSync(
    historyFilePath(),
    JSON.stringify(history.slice(0, MAX_HISTORY_ENTRIES), null, 2),
    'utf8'
  )
  return history
}

/** Overwrite the whole history file (used by disk reconciliation). */
export function saveHistory(entries: HistoryEntry[]): HistoryEntry[] {
  const trimmed = entries.slice(0, MAX_HISTORY_ENTRIES)
  writeFileSync(historyFilePath(), JSON.stringify(trimmed, null, 2), 'utf8')
  return trimmed
}

export function ensureArchiveFile(archivePath: string): void {
  ensureDir(join(archivePath, '..'))
  if (!existsSync(archivePath)) {
    writeFileSync(archivePath, '', 'utf8')
  }
}

export function extractArtistSlug(url: string): string {
  try {
    const parsed = new URL(url)
    const parts = parsed.pathname.split('/').filter(Boolean)
    if (parts.length >= 1 && parts[0] !== 'tracks' && parts[0] !== 'sets') {
      return parts[0]
    }
  } catch {
    // ignore
  }
  return 'downloads'
}
