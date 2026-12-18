import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { appendArchiveId, readArchiveIds } from '../src/main/archiveMutate.ts'
import { fingerprintFile } from '../src/main/fingerprint.ts'
import {
  coverJpegFromBytes,
  extractEmbeddedJpeg,
  jpegLongestEdge,
  readCoverJpeg
} from '../src/main/server/coverArt.ts'
import { startSyncServer } from '../src/main/server/createSyncServer.ts'
import { DeviceStore } from '../src/main/server/deviceStore.ts'
import type { HistoryEntry } from '../src/shared/types.ts'

function box(type: string, payload: Buffer): Buffer {
  const head = Buffer.alloc(8)
  head.writeUInt32BE(8 + payload.length, 0)
  head.write(type, 4, 'ascii')
  return Buffer.concat([head, payload])
}

function jpegWithSize(width: number, height: number): Buffer {
  return Buffer.from([
    0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 0x08, (height >> 8) & 0xff, height & 0xff, (width >> 8) & 0xff,
    width & 0xff, 0x01, 0x01, 0x11, 0x00, 0xff, 0xd9
  ])
}

function m4aWithCover(jpeg: Buffer): Buffer {
  const cover = box('covr', jpeg)
  const ilst = box('ilst', cover)
  const meta = box('meta', Buffer.concat([Buffer.alloc(4), ilst]))
  const udta = box('udta', meta)
  const moov = box('moov', udta)
  const mdat = box('mdat', Buffer.from('audio-bytes-without-art'))
  return Buffer.concat([box('ftyp', Buffer.from('M4A ', 'ascii')), moov, mdat])
}

function id3WithJpeg(jpeg: Buffer): Buffer {
  const body = Buffer.concat([
    Buffer.from([0]),
    Buffer.from('image/jpeg\0', 'ascii'),
    Buffer.from([3, 0]),
    jpeg
  ])
  const frameHead = Buffer.alloc(10)
  frameHead.write('APIC', 0, 'ascii')
  frameHead.writeUInt32BE(body.length, 4)
  const frame = Buffer.concat([frameHead, body])
  const header = Buffer.alloc(10)
  header.write('ID3', 0, 'ascii')
  header[3] = 3
  const size = frame.length
  header[6] = (size >> 21) & 0x7f
  header[7] = (size >> 14) & 0x7f
  header[8] = (size >> 7) & 0x7f
  header[9] = size & 0x7f
  return Buffer.concat([header, frame, Buffer.from('not-a-picture')])
}

test('an m4a cover atom yields its jpeg', () => {
  const jpeg = jpegWithSize(8, 8)
  const found = extractEmbeddedJpeg(m4aWithCover(jpeg))
  assert.ok(found)
  assert.deepEqual(found, jpeg)
  assert.equal(jpegLongestEdge(found), 8)
})

test('audio bytes that are not a cover atom are ignored', () => {
  const jpeg = jpegWithSize(8, 8)
  const file = Buffer.concat([
    box('ftyp', Buffer.from('M4A ', 'ascii')),
    box('mdat', jpeg),
    box('moov', box('udta', Buffer.alloc(0)))
  ])
  assert.equal(extractEmbeddedJpeg(file), null)
})

test('an id3 picture frame yields its jpeg', () => {
  const jpeg = jpegWithSize(4, 6)
  const found = extractEmbeddedJpeg(id3WithJpeg(jpeg))
  assert.ok(found)
  assert.deepEqual(found, jpeg)
})

test('a wide cover is passed to the shrink function', () => {
  const wide = m4aWithCover(jpegWithSize(320, 180))
  let seen = 0
  const small = jpegWithSize(10, 10)
  const fitted = coverJpegFromBytes(wide, (_jpeg, edge) => {
    seen = edge
    return small
  })
  assert.equal(seen, 160)
  assert.deepEqual(fitted, small)
})

test('a file with no jpeg cover stays empty', () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  assert.equal(extractEmbeddedJpeg(m4aWithCover(png)), null)
})

test('the art route returns the embedded jpeg and a plain miss', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'pk-tunez-art-'))
  const withArt = join(dir, 'Snowman.m4a')
  const plain = join(dir, 'Quiet.m4a')
  const jpeg = jpegWithSize(12, 12)
  writeFileSync(withArt, m4aWithCover(jpeg))
  writeFileSync(plain, Buffer.from('no-art', 'utf8'))
  const history: HistoryEntry[] = [
    {
      trackId: 'art-1',
      title: 'Snowman',
      artist: 'Ness',
      url: 'https://www.youtube.com/watch?v=art-1',
      filePath: withArt,
      sizeBytes: 12,
      ts: 1,
      source: 'youtube'
    },
    {
      trackId: 'plain-1',
      title: 'Quiet',
      artist: 'Ness',
      url: 'https://www.youtube.com/watch?v=plain-1',
      filePath: plain,
      sizeBytes: 6,
      ts: 2,
      source: 'youtube'
    }
  ]
  const devices = new DeviceStore(join(dir, 'devices.json'))
  const archivePath = join(dir, 'download-archive.txt')
  writeFileSync(archivePath, '', 'utf8')
  const server = await startSyncServer({
    port: 0,
    host: '127.0.0.1',
    version: 'test',
    devices,
    downloadDir: dir,
    getHistory: () => history,
    addTrack: () => undefined,
    readArchiveIds: () => readArchiveIds(archivePath),
    appendArchiveId: (source, trackId) => {
      appendArchiveId(archivePath, source, trackId)
    },
    fingerprintFile: async (filePath) => {
      const stamped = await fingerprintFile(filePath)
      if (!stamped) return null
      return {
        fingerprint: stamped.fingerprint,
        sizeBytes: stamped.stamp.sizeBytes,
        mtimeMs: stamped.stamp.mtimeMs
      }
    }
  })
  const base = `http://127.0.0.1:${server.port}`
  try {
    assert.equal((await fetch(`${base}/api/v1/tracks/art-1/art`)).status, 401)
    const code = devices.issueCode().code
    const paired = await fetch(`${base}/api/v1/pair`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code, name: 'Pixel' })
    })
    const token = ((await paired.json()) as { token: string }).token
    const auth = { authorization: `Bearer ${token}` }
    const art = await fetch(`${base}/api/v1/tracks/${encodeURIComponent('art-1')}/art`, { headers: auth })
    assert.equal(art.status, 200)
    assert.equal(art.headers.get('content-type'), 'image/jpeg')
    assert.deepEqual(Buffer.from(await art.arrayBuffer()), jpeg)
    assert.deepEqual(readCoverJpeg(withArt), jpeg)
    const miss = await fetch(`${base}/api/v1/tracks/plain-1/art`, { headers: auth })
    assert.equal(miss.status, 404)
    const gone = await fetch(`${base}/api/v1/tracks/missing/art`, { headers: auth })
    assert.equal(gone.status, 404)
  } finally {
    await server.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a cover stored in a data atom still yields the jpeg', () => {
  const jpeg = jpegWithSize(8, 8)
  const prefix = Buffer.alloc(8)
  prefix.writeUInt32BE(13, 0)
  const wrapped = box('covr', box('data', Buffer.concat([prefix, jpeg])))
  const file = Buffer.concat([
    box('ftyp', Buffer.from('M4A ', 'ascii')),
    box('moov', box('udta', box('meta', Buffer.concat([Buffer.alloc(4), box('ilst', wrapped)])))),
    box('mdat', Buffer.from('audio'))
  ])
  assert.deepEqual(extractEmbeddedJpeg(file), jpeg)
})

test('a png cover becomes the jpeg from the shrink function', () => {
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from('IEND'),
    Buffer.from([0, 0, 0, 0])
  ])
  const small = jpegWithSize(4, 4)
  const fitted = coverJpegFromBytes(m4aWithCover(png), () => small)
  assert.deepEqual(fitted, small)
  assert.equal(extractEmbeddedJpeg(m4aWithCover(png)), null)
})
