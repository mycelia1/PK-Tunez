export type PhoneTrackText = {
  title: string
  artist: string
}

/** Tracks on this phone whose title or artist contains the query. A blank query keeps the full list. */
export function filterPhoneTracks<T extends PhoneTrackText>(tracks: T[], query: string): T[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return tracks
  return tracks.filter((track) => {
    const title = track.title.toLowerCase()
    const artist = track.artist.toLowerCase()
    return title.includes(needle) || artist.includes(needle)
  })
}

/** One track from the list. An empty list returns null. */
export function pickRandomPhoneTrack<T>(tracks: T[], random: () => number = Math.random): T | null {
  if (tracks.length === 0) return null
  const index = Math.min(tracks.length - 1, Math.max(0, Math.floor(random() * tracks.length)))
  return tracks[index] ?? null
}
