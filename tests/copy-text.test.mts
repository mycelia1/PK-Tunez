import assert from 'node:assert/strict'
import { test } from 'node:test'
import { copyText } from '../src/renderer/src/utils/copyText.ts'

const publicLink = 'https://example.trycloudflare.com'

test('a working clipboard returns copied and receives the URL', async () => {
  let received = ''
  const result = await copyText(publicLink, {
    writeText: async (value) => {
      received = value
    }
  })
  assert.equal(result, 'copied')
  assert.equal(received, publicLink)
})

test('a missing writeText returns failed', async () => {
  assert.equal(await copyText(publicLink, undefined), 'failed')
  assert.equal(await copyText(publicLink, {}), 'failed')
})

test('a rejected writeText returns failed', async () => {
  const result = await copyText(publicLink, {
    writeText: async () => {
      throw new Error('denied')
    }
  })
  assert.equal(result, 'failed')
})
