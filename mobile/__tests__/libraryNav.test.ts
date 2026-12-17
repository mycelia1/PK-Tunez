import { randomDownloadLabel, randomScope, randomTrackQuery } from '../src/libraryNav'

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
