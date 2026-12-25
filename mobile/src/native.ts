import { NativeModules } from 'react-native'

export interface PkNative {
  deviceName(): Promise<string>
  musicDir(): Promise<string>
  consumeShare(): Promise<string | null>
  readText(name: string): Promise<string>
  writeText(name: string, text: string): Promise<boolean>
  downloadAudio?(
    url: string,
    outputDir: string,
    playlist: boolean
  ): Promise<Array<{ path: string; fileName: string }>>
  /** Keep a track that still exists. A deleted or trashed file returns null. */
  relocateTracks(paths: string[]): Promise<Array<string | null>>
  downloadToFile(url: string, headers: Record<string, string>, dest: string): Promise<string>
  uploadFile(
    url: string,
    headers: Record<string, string>,
    filePath: string
  ): Promise<{ status: number; body: string }>
  saveTextFile(name: string, text: string): Promise<string>
  openFile(filePath: string): Promise<boolean>
  /**
   * Holds background work. Android uses the dataSync foreground service.
   * iOS uses beginBackgroundTask. Nested calls share one hold.
   */
  beginBackgroundWork?(): Promise<boolean>
  endBackgroundWork?(): Promise<boolean>
  /** Local notice. Android and iOS. This is not a remote push. */
  notifyReady?(title: string, body: string): Promise<boolean>
}

export function pkNative(): PkNative | null {
  const native = NativeModules.PkDownload as PkNative | undefined
  return native ?? null
}
