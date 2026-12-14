import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  mapServeFailure,
  readTailscaleStatus,
  resolveTailscalePath,
  servePublishesLocalPort,
  serveStartArgs,
  serveStopCommands,
  TAILSCALE_HTTPS,
  TAILSCALE_MAGICDNS,
  TAILSCALE_MISSING,
  TAILSCALE_OFFLINE,
  TAILSCALE_RETRY_MS,
  tailscaleHttpsUrl
} from '../src/main/server/tailscalePlan.ts'

const ourServe = JSON.stringify({
  TCP: { '443': { HTTPS: true } },
  Web: {
    'desktop.tailnet.ts.net:443': {
      Handlers: { '/': { Proxy: 'http://127.0.0.1:47321' } }
    }
  }
})

test('a Tailscale DNS name becomes one https address', () => {
  assert.equal(tailscaleHttpsUrl('desktop.tailnet.ts.net.'), 'https://desktop.tailnet.ts.net')
  assert.equal(tailscaleHttpsUrl(''), null)
  assert.equal(readTailscaleStatus('not-json').error, TAILSCALE_OFFLINE)
  const signedOut = readTailscaleStatus(JSON.stringify({ BackendState: 'NeedsLogin' }))
  assert.equal(signedOut.error, TAILSCALE_OFFLINE)
  const noDns = readTailscaleStatus(JSON.stringify({ BackendState: 'Running', Self: { Online: true, DNSName: '' } }))
  assert.equal(noDns.error, TAILSCALE_MAGICDNS)
  const ready = readTailscaleStatus(
    JSON.stringify({ BackendState: 'Running', Self: { Online: true, DNSName: 'desktop.tailnet.ts.net.' } })
  )
  assert.equal(ready.url, 'https://desktop.tailnet.ts.net')
  assert.equal(ready.error, null)
})

test('Serve starts in the background on the local port', () => {
  assert.deepEqual(serveStartArgs(47321), ['serve', '--bg', 'http://127.0.0.1:47321'])
  assert.equal(TAILSCALE_RETRY_MS, 15000)
})

test('Serve failures map to the PSI sentences', () => {
  assert.equal(mapServeFailure('', true), TAILSCALE_MISSING)
  assert.equal(mapServeFailure('Tailscale DNS is not enabled', false), TAILSCALE_MAGICDNS)
  assert.equal(mapServeFailure('HTTPS is not enabled for this tailnet', false), TAILSCALE_HTTPS)
  assert.equal(
    mapServeFailure('The Tailscale HTTPS certificate feature is not enabled', false),
    TAILSCALE_HTTPS
  )
})

test('the Tailscale program path follows the operating system', () => {
  assert.equal(
    resolveTailscalePath('win32', (path) => path.endsWith('tailscale.exe') && path.includes('Program Files')),
    'C:\\Program Files\\Tailscale\\tailscale.exe'
  )
  assert.equal(
    resolveTailscalePath('win32', () => false),
    'tailscale.exe'
  )
  assert.equal(
    resolveTailscalePath('darwin', (path) => path.includes('Tailscale.app')),
    '/Applications/Tailscale.app/Contents/MacOS/Tailscale'
  )
  assert.equal(resolveTailscalePath('darwin', () => false), 'tailscale')
  assert.equal(resolveTailscalePath('linux', () => false), 'tailscale')
})

test('stopping Serve removes only this port', () => {
  assert.deepEqual(serveStopCommands(ourServe, 47321), [['serve', 'off']])
  assert.equal(servePublishesLocalPort(ourServe, 47321), true)

  const otherPath = JSON.stringify({
    Web: {
      'h.ts.net:443': {
        Handlers: {
          '/': { Proxy: 'http://127.0.0.1:47321' },
          '/files': { Proxy: 'http://127.0.0.1:8080' }
        }
      }
    }
  })
  assert.deepEqual(serveStopCommands(otherPath, 47321), [['serve', '--https=443', '--set-path=/', 'off']])

  const ssh = JSON.stringify({
    TCP: { '443': { HTTPS: true }, '22': { TCPForward: '127.0.0.1:22' } },
    Web: { 'h.ts.net:443': { Handlers: { '/': { Proxy: 'http://127.0.0.1:47321' } } } }
  })
  assert.deepEqual(serveStopCommands(ssh, 47321), [['serve', '--https=443', 'off']])

  const absent = JSON.stringify({
    Web: { 'h.ts.net:443': { Handlers: { '/': { Proxy: 'http://127.0.0.1:8080' } } } }
  })
  assert.deepEqual(serveStopCommands(absent, 47321), [])
  assert.equal(servePublishesLocalPort(absent, 47321), false)
  assert.deepEqual(serveStopCommands('{}', 47321), [])
  assert.deepEqual(serveStopCommands('nope', 47321), [])
})
