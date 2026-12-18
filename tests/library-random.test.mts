import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { startSyncServer } from '../src/main/server/createSyncServer.ts'
import { DeviceStore } from '../src/main/server/deviceStore.ts'
import type { HistoryEntry } from '../src/shared/types.ts'

test('the random route stays inside the open folder', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'pk-tunez-random-'))
  const downloadDir = join(dir, 'music')
  const snowPath = join(downloadDir, 'Lunatik Nation', 'Snowman.m4a')
  const childPath = join(downloadDir, 'Lunatik Nation', 'Vol 1', 'Other tune.m4a')
  const rootPath = join(downloadDir, 'Root song.m4a')
  mkdirSync(join(downloadDir, 'Lunatik Nation', 'Vol 1'), { recursive: true })
  writeFileSync(snowPath, 'snow', 'utf8')
  writeFileSync(childPath, 'child', 'utf8')
  writeFileSync(rootPath, 'root', 'utf8')

  const history: HistoryEntry[] = [
    {
      trackId: 'snow',
      title: 'Snowman',
      artist: 'Ness',
      url: '',
      filePath: snowPath,
      sizeBytes: 4,
      ts: 3,
      source: 'youtube'
    },
    {
      trackId: 'child',
      title: 'Other tune',
      artist: 'Ness',
      url: '',
      filePath: childPath,
      sizeBytes: 5,
      ts: 2,
      source: 'youtube'
    },
    {
      trackId: 'root',
      title: 'Root song',
      artist: 'Ness',
      url: 'https://example.test/root',
      filePath: rootPath,
      sizeBytes: 4,
      ts: 1,
      source: 'youtube'
    }
  ]

  const devices = new DeviceStore(join(dir, 'devices.json'))
  const server = await startSyncServer({
    port: 0,
    host: '127.0.0.1',
    version: 'test',
    devices,
    downloadDir,
    getHistory: () => history,
    addTrack: () => undefined,
    readArchiveIds: () => new Set(),
    appendArchiveId: () => undefined,
    fingerprintFile: async () => null
  })

  const base = `http://127.0.0.1:${server.port}`
  try {
    const code = devices.issueCode().code
    const paired = await fetch(`${base}/api/v1/pair`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code, name: 'Pixel' })
    })
    assert.equal(paired.status, 200)
    const token = ((await paired.json()) as { token: string }).token
    const headers = { authorization: `Bearer ${token}` }

    for (let i = 0; i < 8; i += 1) {
      const response = await fetch(`${base}/api/v1/library/random?dir=Lunatik+Nation`, { headers })
      assert.equal(response.status, 200)
      const body = (await response.json()) as { track: { title: string; folder?: string } }
      assert.equal(body.track.title, 'Snowman')
      assert.equal(body.track.folder, 'Lunatik Nation')
    }

    const encoded = await fetch(
      `${base}/api/v1/library/random?dir=${encodeURIComponent('Lunatik Nation')}`,
      { headers }
    )
    assert.equal(encoded.status, 200)
    const encodedBody = (await encoded.json()) as { track: { title: string } }
    assert.equal(encodedBody.track.title, 'Snowman')

    const missing = await fetch(`${base}/api/v1/library/random?dir=Missing`, { headers })
    assert.equal(missing.status, 404)
    const missingBody = (await missing.json()) as { error: string }
    assert.equal(missingBody.error, 'No tracks match.')

    const search = await fetch(`${base}/api/v1/library/random?q=root`, { headers })
    assert.equal(search.status, 200)
    const searchBody = (await search.json()) as { track: { title: string } }
    assert.equal(searchBody.track.title, 'Root song')
  } finally {
    await server.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
