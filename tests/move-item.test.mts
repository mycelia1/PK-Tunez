import assert from 'node:assert/strict'
import { test } from 'node:test'
import { moveItem } from '../src/shared/moveItem.ts'

test('moveItem moves a track up and down', () => {
  const tracks = ['a', 'b', 'c', 'd']
  assert.deepEqual(moveItem(tracks, 0, 2), ['b', 'c', 'a', 'd'])
  assert.deepEqual(moveItem(tracks, 3, 1), ['a', 'd', 'b', 'c'])
  assert.deepEqual(tracks, ['a', 'b', 'c', 'd'])
})
