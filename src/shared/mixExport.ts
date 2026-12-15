import type { PhoneMix } from './serverProtocol'
import { stripInvalidFilenameChars } from './sources'

/** Safe file name for the tracklist written next to the copied mix files. */
export function mixTracklistFileName(name: string): string {
  const stripped = stripInvalidFilenameChars(name)
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.\s]+$/g, '')
  const safe = stripped.slice(0, 120).replace(/[.\s]+$/g, '') || 'Mix'
  return `${safe}.txt`
}

/** Plain-text tracklist. Numbers use at least two digits so they match the copied file names. */
export function formatMixTracklist(mix: PhoneMix, padWidth?: number): string {
  const name = mix.name.trim() || 'Mix'
  if (mix.tracks.length === 0) return `${name}\n\nNo tracks.`
  const width = padWidth ?? Math.max(2, String(mix.tracks.length).length)
  const lines = mix.tracks.map((track, index) => {
    const title = track.title.trim() || 'Untitled'
    const artist = track.artist.trim()
    const number = String(index + 1).padStart(width, '0')
    return artist ? `${number}. ${title} — ${artist}` : `${number}. ${title}`
  })
  return [name, '', ...lines].join('\n')
}
