import assert from 'node:assert/strict'
import { test } from 'node:test'
import { homeLanUrls, isHomeLanIp } from '../src/shared/homeLan.ts'
import {
  endpointsAfterPair,
  probeLan,
  resolveRoute,
  type ProbeFetch
} from '../src/shared/phoneRoute.ts'

test('home Wi-Fi addresses exclude Tailscale and link-local ranges', () => {
  assert.equal(isHomeLanIp('192.168.1.20'), true)
  assert.equal(isHomeLanIp('10.1.2.3'), true)
  assert.equal(isHomeLanIp('172.16.0.1'), true)
  assert.equal(isHomeLanIp('172.31.255.255'), true)
  assert.equal(isHomeLanIp('172.15.0.1'), false)
  assert.equal(isHomeLanIp('172.32.0.1'), false)
  assert.equal(isHomeLanIp('100.70.1.1'), false)
  assert.equal(isHomeLanIp('169.254.1.1'), false)
  assert.equal(isHomeLanIp('8.8.8.8'), false)
  assert.deepEqual(
    homeLanUrls([
      'http://192.168.1.20:47321',
      'http://100.70.1.1:47321',
      'http://169.254.1.1:47321',
      'http://10.1.2.3:47321',
      'http://172.16.0.1:47321',
      'http://8.8.8.8:47321',
      'https://desktop.tailnet.ts.net'
    ]),
    ['http://192.168.1.20:47321', 'http://10.1.2.3:47321', 'http://172.16.0.1:47321']
  )
})

test('a LAN success is used and a timeout falls back to Tailscale', () => {
  const lan = resolveRoute({
    cached: null,
    allowProbe: true,
    winner: 'http://192.168.1.20:47321',
    remote: 'https://desktop.tailnet.ts.net',
    typed: ''
  })
  assert.equal(lan.probed, true)
  assert.equal(lan.route?.choice, 'lan')
  assert.equal(lan.route?.base, 'http://192.168.1.20:47321')

  const away = resolveRoute({
    cached: null,
    allowProbe: true,
    winner: null,
    remote: 'https://desktop.tailnet.ts.net',
    typed: 'http://192.168.1.20:47321'
  })
  assert.equal(away.route?.choice, 'remote')
  assert.equal(away.route?.base, 'https://desktop.tailnet.ts.net')
})

test('a saved choice skips a second probe', () => {
  const cached = { choice: 'lan' as const, base: 'http://192.168.1.20:47321' }
  const skipped = resolveRoute({
    cached,
    allowProbe: false,
    winner: null,
    remote: 'https://desktop.tailnet.ts.net',
    typed: ''
  })
  assert.equal(skipped.probed, false)
  assert.deepEqual(skipped.route, cached)
})

test('pairing keeps the typed address when the server omits one side', () => {
  assert.deepEqual(endpointsAfterPair('http://192.168.1.20:47321', { lan: [], remote: '' }), {
    lan: ['http://192.168.1.20:47321'],
    remote: ''
  })
  assert.deepEqual(endpointsAfterPair('https://desktop.tailnet.ts.net', { lan: [], remote: '' }), {
    lan: [],
    remote: 'https://desktop.tailnet.ts.net'
  })
})

function healthResponse(body: unknown, ok = true): { ok: boolean; json: () => Promise<unknown> } {
  return { ok, json: async () => body }
}

test('the LAN probe uses the first home server that answers', async () => {
  const fetchImpl: ProbeFetch = async (url) => {
    if (url.includes('10.0.0.8')) {
      return healthResponse({
        name: 'pk-tunez',
        lan: ['http://10.0.0.8:47321'],
        remote: 'https://desktop.tailnet.ts.net'
      })
    }
    return new Promise(() => {
      // The other address does not answer.
    })
  }
  const hit = await probeLan({
    urls: ['http://192.168.9.9:47321', 'http://10.0.0.8:47321', 'http://100.64.0.2:47321'],
    token: 'secret',
    timeoutMs: 200,
    fetchImpl
  })
  assert.equal(hit.winner, 'http://10.0.0.8:47321')
  assert.deepEqual(hit.lan, ['http://10.0.0.8:47321'])
  assert.equal(hit.remote, 'https://desktop.tailnet.ts.net')
})

test('a LAN timeout ends without a winner', async () => {
  const fetchImpl: ProbeFetch = (_url, init) =>
    new Promise((_resolve, reject) => {
      init.signal.addEventListener('abort', () => {
        reject(new Error('aborted'))
      })
    })
  const started = Date.now()
  const hit = await probeLan({
    urls: ['http://192.168.1.20:47321'],
    token: 'secret',
    timeoutMs: 40,
    fetchImpl
  })
  assert.equal(hit.winner, null)
  assert.ok(Date.now() - started < 500)
})

test('a response that is not PK-Tunez is not the home server', async () => {
  const fetchImpl: ProbeFetch = async () => healthResponse({ name: 'other' })
  const hit = await probeLan({
    urls: ['http://192.168.1.20:47321'],
    token: 'secret',
    timeoutMs: 200,
    fetchImpl
  })
  assert.equal(hit.winner, null)
})
