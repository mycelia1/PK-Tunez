export function randomDownloadLabel(input: { folderPath: string; searchActive: boolean }): string {
  if (input.folderPath.trim()) return 'Download random track from this folder'
  if (input.searchActive) return 'Download random track from these results'
  return 'Download random song'
}

/** Folder wins. An active search uses the query from the last Search press. */
export function randomScope(input: {
  folderPath: string
  searchActive: boolean
  submittedQuery: string
}): { q: string; dir: string } {
  const dir = input.folderPath.trim()
  if (dir) return { q: '', dir }
  if (input.searchActive) return { q: input.submittedQuery.trim(), dir: '' }
  return { q: '', dir: '' }
}

/** Query string for GET /api/v1/library/random. Empty when the pick is the whole library. */
export function randomTrackQuery(scope: { q: string; dir: string }): string {
  const params = new URLSearchParams()
  if (scope.q) params.set('q', scope.q)
  if (scope.dir) params.set('dir', scope.dir)
  const query = params.toString()
  return query ? `?${query}` : ''
}

/** True when the chosen track stays inside the folder or the search that was sent. */
export function trackInScope(
  track: { title: string; artist: string; url: string; folder?: string },
  scope: { q: string; dir: string }
): boolean {
  if (scope.dir && (track.folder ?? '') !== scope.dir) return false
  if (!scope.q) return true
  const haystack = `${track.title}\n${track.artist}\n${track.url}\n${track.folder ?? ''}`.toLowerCase()
  return haystack.includes(scope.q.toLowerCase())
}
