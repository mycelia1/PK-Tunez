import { randomDownloadLabel } from '../src/libraryNav'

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
