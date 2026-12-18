import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatMixTracklist, mixTracklistFileName } from '../src/shared/mixExport.ts'
import type { PhoneMix } from '../src/shared/serverProtocol.ts'

function mix(partial: Partial<PhoneMix> & Pick<PhoneMix, 'tracks'>): PhoneMix {
  return {
    id: 'mix-1',
    name: 'Night Drive',
    ...partial
  }
}

test('a mix lists the name and each track with its artist', () => {
  const text = formatMixTracklist(
    mix({
      tracks: [
        { trackId: 'a', title: 'First Light', artist: 'Ada' },
        { trackId: 'b', title: 'Second Wind', artist: 'Bo' }
      ]
    })
  )
  assert.equal(text, 'Night Drive\n\n01. First Light — Ada\n02. Second Wind — Bo')
})

test('a track with no artist omits the dash', () => {
  const text = formatMixTracklist(
    mix({
      tracks: [{ trackId: 'a', title: 'Solo', artist: '  ' }]
    })
  )
  assert.equal(text, 'Night Drive\n\n01. Solo')
})

test('an empty mix names itself and says there are no tracks', () => {
  const text = formatMixTracklist(mix({ name: '  ', tracks: [] }))
  assert.equal(text, 'Mix\n\nNo tracks.')
})

test('a mix file name drops characters that are unsafe on Windows', () => {
  assert.equal(mixTracklistFileName('Night: Drive/One'), 'Night DriveOne.txt')
  assert.equal(mixTracklistFileName('   '), 'Mix.txt')
  assert.equal(mixTracklistFileName('Mix.'), 'Mix.txt')
})

test('a wider pad keeps the same numbers as the copied files', () => {
  const text = formatMixTracklist(
    mix({ tracks: [{ trackId: 'a', title: 'Solo', artist: 'Ada' }] }),
    3
  )
  assert.equal(text, 'Night Drive\n\n001. Solo — Ada')
})
