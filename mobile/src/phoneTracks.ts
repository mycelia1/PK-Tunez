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
