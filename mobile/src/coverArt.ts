/** Image request for album art stored on the home server. */
export function coverArtSource(
  base: string,
  token: string,
  trackId: string
): { uri: string; headers: { authorization: string } } | null {
  const root = base.trim().replace(/\/$/, '')
  const id = trackId.trim()
  const auth = token.trim()
  if (!root || !auth || !id) return null
  return {
    uri: `${root}/api/v1/tracks/${encodeURIComponent(id)}/art`,
    headers: { authorization: `Bearer ${auth}` }
  }
}
