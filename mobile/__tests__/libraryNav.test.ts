import { randomDownloadLabel, randomScope, randomTrackQuery, trackInScope } from '../src/libraryNav'

test('the random button names the current folder or search', () => {
  expect(randomDownloadLabel({ folderPath: '', searchActive: false })).toBe('Download random song')
  expect(randomDownloadLabel({ folderPath: 'Lunatik Nation', searchActive: false })).toBe(
    'Download random track from this folder'
  )
  expect(randomDownloadLabel({ folderPath: '', searchActive: true })).toBe(
    'Download random track from these results'
  )
  expect(randomDownloadLabel({ folderPath: 'Lunatik Nation', searchActive: true })).toBe(
    'Download random track from this folder'
  )
})

test('random scope follows the open folder', () => {
  expect(
    randomScope({ folderPath: 'Lunatik Nation', searchActive: true, submittedQuery: 'snow' })
  ).toEqual({ q: '', dir: 'Lunatik Nation' })
  expect(randomTrackQuery({ q: '', dir: 'Lunatik Nation' })).toBe('?dir=Lunatik+Nation')
})

test('random scope uses the submitted search, not a later edit', () => {
  expect(randomScope({ folderPath: '', searchActive: true, submittedQuery: 'snow' })).toEqual({
    q: 'snow',
    dir: ''
  })
  expect(randomTrackQuery({ q: 'snow', dir: '' })).toBe('?q=snow')
})

test('the library root has no random filter', () => {
  expect(randomScope({ folderPath: '  ', searchActive: false, submittedQuery: 'snow' })).toEqual({
    q: '',
    dir: ''
  })
  expect(randomTrackQuery({ q: '', dir: '' })).toBe('')
})

test('trackInScope keeps a track in the open folder', () => {
  const snow = { title: 'Snowman', artist: 'Ness', url: '', folder: 'Lunatik Nation' }
  const other = { title: 'Other tune', artist: 'Ness', url: '', folder: 'Other' }
  expect(trackInScope(snow, { q: '', dir: 'Lunatik Nation' })).toBe(true)
  expect(trackInScope(other, { q: '', dir: 'Lunatik Nation' })).toBe(false)
  expect(trackInScope({ ...snow, folder: 'Lunatik Nation/Vol 1' }, { q: '', dir: 'Lunatik Nation' })).toBe(
    false
  )
})

test('trackInScope keeps a track in the search', () => {
  const root = { title: 'Root song', artist: 'Ness', url: 'https://example.test/root', folder: '' }
  expect(trackInScope(root, { q: 'root', dir: '' })).toBe(true)
  expect(trackInScope({ title: 'Snowman', artist: 'Ness', url: '', folder: 'Lunatik Nation' }, { q: 'root', dir: '' })).toBe(
    false
  )
})

test('trackInScope allows any track when the pick is the whole library', () => {
  expect(trackInScope({ title: 'Snowman', artist: 'Ness', url: '', folder: 'Lunatik Nation' }, { q: '', dir: '' })).toBe(
    true
  )
})
