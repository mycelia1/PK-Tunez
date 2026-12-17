import { filterPhoneTracks } from '../src/phoneTracks'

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
