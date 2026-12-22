import { AppState, PermissionsAndroid, Platform } from 'react-native'
import { pkNative } from './native'

/** One local notice after a download saves tracks. A count of zero posts nothing. */
export function readyToPlayNotice(count: number, title = ''): { title: string; body: string } | null {
  if (!Number.isFinite(count) || count < 1) return null
  const name = title.trim()
  if (count === 1 && name) return { title: 'Ready to play', body: `${name} is ready to play.` }
  if (count === 1) return { title: 'Ready to play', body: '1 track is ready to play.' }
  return { title: 'Ready to play', body: `${count} tracks are ready to play.` }
}

/** Post the ready notice only when the app is not in the foreground. */
export function shouldPostReadyNotice(appState: string | null | undefined): boolean {
  return appState !== 'active'
}

export async function notifyReadyToPlay(count: number, title = ''): Promise<void> {
  const notice = readyToPlayNotice(count, title)
  if (!notice) return
  if (!shouldPostReadyNotice(AppState.currentState)) return
  const native = pkNative()
  if (!native?.notifyReady) return
  if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
    try {
      const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      if (!(await PermissionsAndroid.check(permission))) {
        await PermissionsAndroid.request(permission)
      }
    } catch {
      // The system hides the notice when permission is off.
    }
  }
  try {
    await native.notifyReady(notice.title, notice.body)
  } catch {
    // The track is already saved.
  }
}
