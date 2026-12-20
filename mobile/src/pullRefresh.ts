import type { ServerJobView } from '../../src/shared/serverProtocol'

export type RefreshTab = 'Get' | 'Phone' | 'Library' | 'Mix'

export const TAB_REFRESH: Record<RefreshTab, readonly string[]> = {
  Phone: ['reconnect', 'rescan', 'retry'],
  Library: ['reconnect', 'reload', 'art'],
  Mix: ['reconnect', 'mixes', 'art'],
  Get: ['reconnect', 'jobs']
}

/** Header text when the home server and the phone app are different builds. */
export function versionMismatchMessage(serverVersion: string, phoneVersion: string): string | null {
  const server = serverVersion.trim()
  const phone = phoneVersion.trim()
  if (!server || !phone || server === phone) return null
  return `Home server is ${server}. This phone app is ${phone}.`
}

/** Prefer the stored job. Otherwise resume a job that is still running. */
export function pickResumeJob(input: {
  stored: ServerJobView | null
  jobs: ServerJobView[]
}): ServerJobView | null {
  if (input.stored) return input.stored
  return input.jobs.find((job) => job.status === 'running') ?? null
}

export function missingJobTracks(job: ServerJobView, phoneTrackIds: string[]): string[] {
  const have = new Set(phoneTrackIds)
  return (job.trackIds ?? []).filter((id) => id.trim() && !have.has(id))
}

export function joinRefreshMessage(base: string, versionNote: string | null): string {
  if (!versionNote) return base
  if (!base.trim()) return versionNote
  return `${base}\n${versionNote}`
}
