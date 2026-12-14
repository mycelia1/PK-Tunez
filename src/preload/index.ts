import { contextBridge, ipcRenderer } from 'electron'
import type { PhoneReport } from '../shared/phoneReport'
import { IPC } from '../shared/ipc'
import type {
  AppSettings,
  DownloadRequest,
  ImportMode,
  ImportResult,
  LibraryScanProgress,
  FilenameCleanupResult,
  LibraryScanResult,
  MixLibrary,
  MixState,
  ResolvedAudioPath,
  ScdlEvent
} from '../shared/types'
import type { PairingTicket, ServerStatus } from '../shared/serverProtocol'

const api = {
  platform: process.platform,
  startDownload: (request: DownloadRequest) => ipcRenderer.invoke(IPC.START_DOWNLOAD, request),
  cancelDownload: () => ipcRenderer.invoke(IPC.CANCEL_DOWNLOAD),
  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke(IPC.GET_SETTINGS),
  saveSettings: (settings: Partial<AppSettings>): Promise<AppSettings> =>
    ipcRenderer.invoke(IPC.SAVE_SETTINGS, settings),
  getHistory: () => ipcRenderer.invoke(IPC.GET_HISTORY),
  pickFolder: (): Promise<string | null> => ipcRenderer.invoke(IPC.PICK_FOLDER),
  pickArchiveFile: (): Promise<string | null> => ipcRenderer.invoke(IPC.PICK_ARCHIVE_FILE),
  downloadArchiveFile: (
    sourcePath: string
  ): Promise<{ ok: boolean; error?: string; savedPath?: string; cancelled?: boolean }> =>
    ipcRenderer.invoke(IPC.DOWNLOAD_ARCHIVE_FILE, sourcePath),
  resolveAudioPath: (filePath: string, trackId?: string): Promise<ResolvedAudioPath> =>
    ipcRenderer.invoke(IPC.RESOLVE_AUDIO_PATH, filePath, trackId),
  resolveAudioPaths: (
    items: Array<{ filePath: string; trackId?: string }>
  ): Promise<ResolvedAudioPath[]> => ipcRenderer.invoke(IPC.RESOLVE_AUDIO_PATHS, items),
  fileExists: (filePath: string, trackId?: string): Promise<boolean> =>
    ipcRenderer.invoke(IPC.FILE_EXISTS, filePath, trackId),
  openInDefaultPlayer: (filePath: string): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke(IPC.OPEN_IN_DEFAULT_PLAYER, filePath),
  openFolder: (folderPath: string): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke(IPC.OPEN_FOLDER, folderPath),
  getSessions: () => ipcRenderer.invoke(IPC.GET_SESSIONS),
  getPhoneReports: (): Promise<PhoneReport[]> => ipcRenderer.invoke(IPC.GET_PHONE_REPORTS),
  openLogsFolder: (): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke(IPC.OPEN_LOGS_FOLDER),
  getMixes: (): Promise<MixLibrary> => ipcRenderer.invoke(IPC.GET_MIXES),
  getMix: (mixId?: string): Promise<MixState | null> => ipcRenderer.invoke(IPC.GET_MIX, mixId),
  saveMix: (mix: MixState): Promise<MixState> => ipcRenderer.invoke(IPC.SAVE_MIX, mix),
  createMix: (name?: string): Promise<MixLibrary> => ipcRenderer.invoke(IPC.CREATE_MIX, name),
  deleteMix: (mixId: string): Promise<MixLibrary> => ipcRenderer.invoke(IPC.DELETE_MIX, mixId),
  setActiveMix: (mixId: string): Promise<MixLibrary> => ipcRenderer.invoke(IPC.SET_ACTIVE_MIX, mixId),
  openMixPlaylist: (mixId?: string): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke(IPC.OPEN_MIX_PLAYLIST, mixId),
  exportMix: (mixId?: string) => ipcRenderer.invoke(IPC.EXPORT_MIX, mixId),
  importTracks: (mode: ImportMode): Promise<ImportResult> =>
    ipcRenderer.invoke(IPC.IMPORT_TRACKS, mode),
  scanLibrary: (): Promise<LibraryScanResult> => ipcRenderer.invoke(IPC.SCAN_LIBRARY),
  cleanupFilenames: (apply: boolean): Promise<FilenameCleanupResult> =>
    ipcRenderer.invoke(IPC.CLEANUP_FILENAMES, apply),
  getServerStatus: (): Promise<ServerStatus> => ipcRenderer.invoke(IPC.GET_SERVER_STATUS),
  createPairing: (): Promise<PairingTicket | { error: string }> =>
    ipcRenderer.invoke(IPC.CREATE_PAIRING),
  retryTailscale: (): Promise<ServerStatus> => ipcRenderer.invoke(IPC.RETRY_TAILSCALE),
  revokeDevice: (id: string): Promise<ServerStatus> => ipcRenderer.invoke(IPC.REVOKE_DEVICE, id),
  onEvent: (callback: (event: ScdlEvent) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: ScdlEvent) => callback(payload)
    ipcRenderer.on(IPC.EVENT, listener)
    return () => ipcRenderer.removeListener(IPC.EVENT, listener)
  },
  onPhoneReport: (callback: (report: PhoneReport) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: PhoneReport) => callback(payload)
    ipcRenderer.on(IPC.PHONE_REPORT, listener)
    return () => ipcRenderer.removeListener(IPC.PHONE_REPORT, listener)
  },
  onLibraryProgress: (callback: (progress: LibraryScanProgress) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: LibraryScanProgress) =>
      callback(payload)
    ipcRenderer.on(IPC.LIBRARY_PROGRESS, listener)
    return () => ipcRenderer.removeListener(IPC.LIBRARY_PROGRESS, listener)
  }
}

contextBridge.exposeInMainWorld('scdl', api)
