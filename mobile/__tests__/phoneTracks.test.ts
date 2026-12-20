import { filterPhoneTracks, pickRandomPhoneTrack } from '../src/phoneTracks'

const tracks = [
  { title: 'Snowman', artist: 'Lunatik' },
  { title: 'Heat', artist: 'Snow Patrol' },
  { title: 'Night', artist: 'Nova' }
]

test('a blank query keeps every track', () => {
  expect(filterPhoneTracks(tracks, '   ')).toBe(tracks)
})

test('the filter matches the title or the artist', () => {
  expect(filterPhoneTracks(tracks, 'snow').map((track) => track.title)).toEqual(['Snowman', 'Heat'])
  expect(filterPhoneTracks(tracks, 'NOVA').map((track) => track.title)).toEqual(['Night'])
})

test('a query with no match returns an empty list', () => {
  expect(filterPhoneTracks(tracks, 'missing')).toEqual([])
})

test('an empty list has no random track', () => {
  expect(pickRandomPhoneTrack([])).toBeNull()
})

test('one track is always the random pick', () => {
  expect(pickRandomPhoneTrack([tracks[0]])).toEqual(tracks[0])
})

test('injected random values pick the matching index', () => {
  expect(pickRandomPhoneTrack(tracks, () => 0)).toEqual(tracks[0])
  expect(pickRandomPhoneTrack(tracks, () => 0.5)).toEqual(tracks[1])
  expect(pickRandomPhoneTrack(tracks, () => 0.99)).toEqual(tracks[2])
})

test('a filtered list never returns a track outside the filter', () => {
  const matched = filterPhoneTracks(tracks, 'snow')
  expect(pickRandomPhoneTrack(matched, () => 0)?.title).toBe('Snowman')
  expect(pickRandomPhoneTrack(matched, () => 0.99)?.title).toBe('Heat')
  expect(matched.map((track) => track.title)).toEqual(['Snowman', 'Heat'])
})
