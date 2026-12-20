import {
  cachedCoverArt,
  clearCoverArtCache,
  coverArtCacheKey,
  coverArtGeneration,
  coverArtSource,
  jpegDataUri,
  storeCoverArt
} from '../src/coverArt'

test('album art comes from the home server', () => {
  expect(coverArtSource('http://127.0.0.1:9/', 'tok', 'a b')).toEqual({
    uri: 'http://127.0.0.1:9/api/v1/tracks/a%20b/art',
    headers: { authorization: 'Bearer tok' }
  })
})

test('a missing token or address has no image request', () => {
  expect(coverArtSource('', 'tok', 'a')).toBeNull()
  expect(coverArtSource('http://127.0.0.1:9', '', 'a')).toBeNull()
  expect(coverArtSource('http://127.0.0.1:9', 'tok', '  ')).toBeNull()
})

test('the image address is not a video site', () => {
  const source = coverArtSource('http://home.example:9', 'tok', 'track')
  expect(source?.uri.startsWith('http://home.example:9/api/v1/tracks/')).toBe(true)
  expect(source?.uri.includes('youtube')).toBe(false)
  expect(source?.uri.includes('soundcloud')).toBe(false)
})

test('a jpeg becomes a data uri for the image view', () => {
  expect(jpegDataUri(new Uint8Array([0xff, 0xd8, 0xff]))).toBe('data:image/jpeg;base64,/9j/')
})

test('the art request carries the bearer token', () => {
  const source = coverArtSource('http://home.example:9', 'tok', 'track')
  expect(source?.headers.authorization).toBe('Bearer tok')
})

test('clearing album art drops the cache and bumps the generation', () => {
  const key = coverArtCacheKey('http://home.example:9/api/v1/tracks/a/art', 'Bearer tok')
  storeCoverArt(key, 'data:image/jpeg;base64,xx')
  const before = coverArtGeneration()
  clearCoverArtCache()
  expect(cachedCoverArt(key)).toBeUndefined()
  expect(coverArtGeneration()).toBe(before + 1)
})
