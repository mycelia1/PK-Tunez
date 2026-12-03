import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lastingTunnelUrl, nextTunnelStep, TUNNEL_MISSING_CODE, tunnelAfterClose } from '../src/main/server/tunnelRetry.ts'

test('a missing cloudflared program does not retry', () => {
  assert.equal(nextTunnelStep({ code: TUNNEL_MISSING_CODE, attempts: 0, missing: false }), 'missing')
  assert.equal(nextTunnelStep({ code: 1, attempts: 0, missing: true }), 'missing')
})

test('a stopped tunnel retries until the limit, then stops', () => {
  assert.equal(nextTunnelStep({ code: 1, attempts: 0, missing: false }), 'retry')
  assert.equal(nextTunnelStep({ code: 1, attempts: 4, missing: false }), 'retry')
  assert.equal(nextTunnelStep({ code: 1, attempts: 5, missing: false }), 'stop')
})

test('a temporary link that already worked asks for a new link instead of a silent replacement', () => {
  assert.equal(
    tunnelAfterClose({ hadPublicUrl: true, quick: true, code: 1, attempts: 0, missing: false }),
    'prompt'
  )
  assert.equal(
    tunnelAfterClose({ hadPublicUrl: false, quick: true, code: 1, attempts: 0, missing: false }),
    'retry'
  )
  assert.equal(
    tunnelAfterClose({ hadPublicUrl: true, quick: false, code: 1, attempts: 0, missing: false }),
    'retry'
  )
})
test('a named tunnel keeps one public address', () => {
  assert.equal(lastingTunnelUrl('token', 'home.example.com'), 'https://home.example.com')
  assert.equal(lastingTunnelUrl('token', 'https://home.example.com/path'), 'https://home.example.com')
  assert.equal(lastingTunnelUrl('', 'home.example.com'), null)
  assert.equal(lastingTunnelUrl('token', '  '), null)
})
