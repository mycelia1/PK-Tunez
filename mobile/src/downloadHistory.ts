/** Download attempts started from the Get tab. Newest row first. */

export type DownloadHistoryStatus = 'running' | 'done' | 'failed'

export interface DownloadHistoryEntry {
  id: string
  url: string
  startedAt: number
  endedAt?: number
  status: DownloadHistoryStatus
  message: string
  titles: string[]
}

export const MAX_DOWNLOAD_HISTORY = 50

function isStatus(value: unknown): value is DownloadHistoryStatus {
  return value === 'running' || value === 'done' || value === 'failed'
}

/** Saved data that is missing or damaged becomes an empty list. */
export function readDownloadHistory(value: unknown): DownloadHistoryEntry[] {
  if (!Array.isArray(value)) return []
  const out: DownloadHistoryEntry[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const row = item as Partial<DownloadHistoryEntry>
    if (typeof row.id !== 'string' || !row.id.trim()) continue
    if (typeof row.url !== 'string') continue
    if (typeof row.startedAt !== 'number' || !Number.isFinite(row.startedAt)) continue
    if (!isStatus(row.status)) continue
    const titles = Array.isArray(row.titles)
      ? row.titles.filter((title): title is string => typeof title === 'string')
      : []
    const entry: DownloadHistoryEntry = {
      id: row.id,
      url: row.url,
      startedAt: row.startedAt,
      status: row.status,
      message: typeof row.message === 'string' ? row.message : '',
      titles
    }
    if (typeof row.endedAt === 'number' && Number.isFinite(row.endedAt)) entry.endedAt = row.endedAt
    out.push(entry)
    if (out.length >= MAX_DOWNLOAD_HISTORY) break
  }
  return out
}

/** Put a Working row first. The same id replaces the older row. */
export function startDownload(
  list: DownloadHistoryEntry[],
  entry: { id: string; url: string; startedAt: number }
): DownloadHistoryEntry[] {
  const next: DownloadHistoryEntry = {
    id: entry.id,
    url: entry.url,
    startedAt: entry.startedAt,
    status: 'running',
    message: 'Downloading...',
    titles: []
  }
  return [next, ...list.filter((item) => item.id !== entry.id)].slice(0, MAX_DOWNLOAD_HISTORY)
}

/** Store the home-server job id on the row that started this download. */
export function attachJobId(list: DownloadHistoryEntry[], localId: string, jobId: string): DownloadHistoryEntry[] {
  const nextId = jobId.trim()
  if (!nextId || localId === nextId) return list
  return list.map((item) => (item.id === localId ? { ...item, id: nextId } : item))
}

/** Mark one row Done or Failed. A missing id leaves the list unchanged. */
export function finishDownload(
  list: DownloadHistoryEntry[],
  id: string,
  result: {
    status: 'done' | 'failed'
    message: string
    titles: string[]
    endedAt: number
  }
): DownloadHistoryEntry[] {
  return list.map((item) =>
    item.id === id
      ? {
          ...item,
          status: result.status,
          message: result.message,
          titles: result.titles,
          endedAt: result.endedAt
        }
      : item
  )
}

/**
 * A resumed home-server job needs a history row.
 * Reuse a Working row with the same link, or add a new row.
 */
export function ensureJobDownload(
  list: DownloadHistoryEntry[],
  job: { id: string; url: string; startedAt: number }
): DownloadHistoryEntry[] {
  if (list.some((item) => item.id === job.id)) return list
  const running = list.find((item) => item.status === 'running' && item.url === job.url)
  if (running) return attachJobId(list, running.id, job.id)
  return startDownload(list, {
    id: job.id,
    url: job.url,
    startedAt: job.startedAt || Date.now()
  })
}

export function downloadStatusLabel(status: DownloadHistoryStatus): string {
  if (status === 'running') return 'Working'
  if (status === 'failed') return 'Failed'
  return 'Done'
}
