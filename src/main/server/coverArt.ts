import { spawnSync } from 'child_process'
import { closeSync, existsSync, openSync, readSync, statSync } from 'fs'
import { join } from 'path'

/** Longest edge of a list thumbnail, in pixels. */
export const COVER_EDGE = 160
const MAX_BOX = 8 * 1024 * 1024
const CACHE_LIMIT = 200

const CONTAINERS = new Set(['moov', 'udta', 'ilst'])

export type JpegShrink = (jpeg: Buffer, edge: number) => Buffer | null

type ReadAt = (position: number, length: number) => Buffer | null

const coverCache = new Map<string, Buffer | null>()
let ffmpegCommand: string | null | undefined

function synchsafe(data: Buffer, offset: number): number {
  return (
    ((data[offset] & 0x7f) << 21) |
    ((data[offset + 1] & 0x7f) << 14) |
    ((data[offset + 2] & 0x7f) << 7) |
    (data[offset + 3] & 0x7f)
  )
}

function isSof(marker: number): boolean {
  return (
    (marker >= 0xc0 && marker <= 0xc3) ||
    (marker >= 0xc5 && marker <= 0xc7) ||
    (marker >= 0xc9 && marker <= 0xcb) ||
    (marker >= 0xcd && marker <= 0xcf)
  )
}

/** Bytes of one JPEG, from SOI through EOI. Returns null when the markers are cut off. */
function sliceJpeg(data: Buffer, start: number): Buffer | null {
  let i = start + 2
  while (i + 1 < data.length) {
    if (data[i] !== 0xff) return null
    while (i < data.length && data[i] === 0xff) i += 1
    if (i >= data.length) return null
    const marker = data[i]
    i += 1
    if (marker === 0xd9) return Buffer.from(data.subarray(start, i))
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue
    if (i + 2 > data.length) return null
    const len = data.readUInt16BE(i)
    if (len < 2 || i + len > data.length) return null
    i += len
  }
  return null
}

function jpegInside(box: Buffer): Buffer | null {
  let from = 0
  const signature = Buffer.from([0xff, 0xd8, 0xff])
  while (from + 4 <= box.length) {
    const start = box.indexOf(signature, from)
    if (start < 0) return null
    const jpeg = sliceJpeg(box, start)
    if (jpeg) return jpeg
    from = start + 2
  }
  return null
}

/** Longest side in pixels. Null when the JPEG has no size marker. */
export function jpegLongestEdge(jpeg: Buffer): number | null {
  let i = 2
  while (i + 1 < jpeg.length) {
    if (jpeg[i] !== 0xff) return null
    while (i < jpeg.length && jpeg[i] === 0xff) i += 1
    if (i >= jpeg.length) return null
    const marker = jpeg[i]
    i += 1
    if (marker === 0xd9) return null
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue
    if (i + 2 > jpeg.length) return null
    const len = jpeg.readUInt16BE(i)
    if (len < 2 || i + len > jpeg.length) return null
    if (isSof(marker)) {
      if (i + 7 > jpeg.length) return null
      const height = jpeg.readUInt16BE(i + 3)
      const width = jpeg.readUInt16BE(i + 5)
      if (width < 1 || height < 1) return null
      return Math.max(width, height)
    }
    i += len
  }
  return null
}

type EmbeddedPicture = { kind: 'jpeg' | 'png'; bytes: Buffer }

function pngInside(box: Buffer): Buffer | null {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const start = box.indexOf(signature)
  if (start < 0) return null
  const end = box.indexOf(Buffer.from('IEND'), start + signature.length)
  if (end < 0 || end + 8 > box.length) return null
  return Buffer.from(box.subarray(start, end + 8))
}

function pictureInside(box: Buffer): EmbeddedPicture | null {
  const jpeg = jpegInside(box)
  if (jpeg) return { kind: 'jpeg', bytes: jpeg }
  const png = pngInside(box)
  if (png) return { kind: 'png', bytes: png }
  return null
}

function apicPicture(body: Buffer): EmbeddedPicture | null {
  if (body.length < 4) return null
  const encoding = body[0]
  if (encoding !== 0 && encoding !== 3) return null
  const mimeEnd = body.indexOf(0, 1)
  if (mimeEnd < 0) return null
  const mime = body.toString('ascii', 1, mimeEnd).toLowerCase()
  const descEnd = body.indexOf(0, mimeEnd + 2)
  if (descEnd < 0) return null
  const payload = body.subarray(descEnd + 1)
  if (mime === 'image/jpeg' || mime === 'image/jpg') {
    const jpeg = jpegInside(payload)
    return jpeg ? { kind: 'jpeg', bytes: jpeg } : null
  }
  if (mime === 'image/png') {
    const png = pngInside(payload)
    return png ? { kind: 'png', bytes: png } : null
  }
  return null
}

function id3Picture(tag: Buffer): EmbeddedPicture | null {
  if (tag.length < 10 || tag.toString('ascii', 0, 3) !== 'ID3') return null
  const version = tag[3]
  if (version !== 3 && version !== 4) return null
  const flags = tag[5]
  if ((flags & 0x80) !== 0 || (flags & 0x40) !== 0) return null
  const tagSize = synchsafe(tag, 6)
  const end = Math.min(tag.length, 10 + tagSize)
  let pos = 10
  while (pos + 10 <= end) {
    const id = tag.toString('ascii', pos, pos + 4)
    if (id === '\0\0\0\0') break
    const size = version === 4 ? synchsafe(tag, pos + 4) : tag.readUInt32BE(pos + 4)
    const bodyStart = pos + 10
    if (size <= 0 || bodyStart + size > end) break
    if (id === 'APIC') {
      const picture = apicPicture(tag.subarray(bodyStart, bodyStart + size))
      if (picture) return picture
    }
    pos = bodyStart + size
  }
  return null
}

function scanAtoms(read: ReadAt, start: number, end: number, depth: number): EmbeddedPicture | null {
  if (depth > 8 || end - start > MAX_BOX * 4) return null
  let pos = start
  while (pos + 8 <= end) {
    const head = read(pos, 8)
    if (!head) return null
    let size = head.readUInt32BE(0)
    const type = head.toString('ascii', 4, 8)
    let header = 8
    if (size === 1) {
      const extended = read(pos + 8, 8)
      if (!extended) return null
      const wide = extended.readBigUInt64BE(0)
      if (wide > BigInt(Number.MAX_SAFE_INTEGER)) return null
      size = Number(wide)
      header = 16
    } else if (size === 0) {
      size = end - pos
    }
    if (size < header || pos + size > end) return null
    const bodyStart = pos + header
    const bodyEnd = pos + size
    if (type === 'covr' && bodyEnd - bodyStart <= MAX_BOX) {
      const box = read(bodyStart, bodyEnd - bodyStart)
      const picture = box ? pictureInside(box) : null
      if (picture) return picture
    } else if (type === 'meta') {
      const found = scanAtoms(read, bodyStart + 4, bodyEnd, depth + 1) ?? scanAtoms(read, bodyStart, bodyEnd, depth + 1)
      if (found) return found
    } else if (CONTAINERS.has(type)) {
      const found = scanAtoms(read, bodyStart, bodyEnd, depth + 1)
      if (found) return found
    }
    pos += size
  }
  return null
}

function extractFromReader(length: number, read: ReadAt): EmbeddedPicture | null {
  if (length < 10) return null
  const head = read(0, 10)
  if (head && head.toString('ascii', 0, 3) === 'ID3') {
    const tagSize = synchsafe(head, 6)
    if (tagSize > 0 && tagSize <= MAX_BOX && 10 + tagSize <= length) {
      const tag = read(0, 10 + tagSize)
      const picture = tag ? id3Picture(tag) : null
      if (picture) return picture
    }
  }
  return scanAtoms(read, 0, length, 0)
}

function pictureFromBytes(data: Buffer): EmbeddedPicture | null {
  return extractFromReader(data.length, (position, length) => {
    if (position < 0 || length < 0 || position + length > data.length) return null
    return data.subarray(position, position + length)
  })
}

/** JPEG embedded in an M4A cover atom or an ID3 picture frame. */
export function extractEmbeddedJpeg(data: Buffer): Buffer | null {
  const picture = pictureFromBytes(data)
  return picture?.kind === 'jpeg' ? picture.bytes : null
}

function asJpeg(bytes: Buffer | null): Buffer | null {
  if (!bytes || bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null
  return bytes
}

function toCoverJpeg(picture: EmbeddedPicture, shrink: JpegShrink | null): Buffer | null {
  if (picture.kind === 'png') {
    if (!shrink) return null
    return asJpeg(shrink(picture.bytes, COVER_EDGE))
  }
  const edge = jpegLongestEdge(picture.bytes)
  if (edge === null || edge <= COVER_EDGE || !shrink) return picture.bytes
  return asJpeg(shrink(picture.bytes, COVER_EDGE)) ?? picture.bytes
}

/** Same rules as the file reader, for tests that pass bytes. */
export function coverJpegFromBytes(data: Buffer, shrink?: JpegShrink | null): Buffer | null {
  const picture = pictureFromBytes(data)
  if (!picture) return null
  return toCoverJpeg(picture, shrink ?? null)
}

function ffmpegCandidates(): string[] {
  const name = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'
  const list = [
    join(process.cwd(), 'resources', 'bin', process.platform, name),
    join(process.cwd(), 'resources', 'bin', name)
  ]
  const resources = (process as { resourcesPath?: unknown }).resourcesPath
  if (typeof resources === 'string' && resources) {
    list.push(join(resources, 'bin', name))
    list.push(join(resources, 'bin', process.platform, name))
  }
  return list
}

function locateFfmpeg(): string | null {
  for (const candidate of ffmpegCandidates()) {
    if (existsSync(candidate)) return candidate
  }
  const name = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'
  const probe = spawnSync(name, ['-version'], { encoding: 'utf8', windowsHide: true, timeout: 3000 })
  if (probe.status === 0) return name
  return null
}

function shrinkJpegWithFfmpeg(jpeg: Buffer, edge: number): Buffer | null {
  if (ffmpegCommand === undefined) ffmpegCommand = locateFfmpeg()
  if (!ffmpegCommand) return null
  const result = spawnSync(
    ffmpegCommand,
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      'pipe:0',
      '-vf',
      `scale=${edge}:${edge}:force_original_aspect_ratio=decrease`,
      '-frames:v',
      '1',
      '-f',
      'image2pipe',
      '-vcodec',
      'mjpeg',
      'pipe:1'
    ],
    { input: jpeg, encoding: 'buffer', maxBuffer: 1024 * 1024, windowsHide: true, timeout: 8000 }
  )
  if (result.status !== 0 || !Buffer.isBuffer(result.stdout) || result.stdout.length < 4) return null
  if (result.stdout[0] !== 0xff || result.stdout[1] !== 0xd8) return null
  return result.stdout
}

function remember(key: string, value: Buffer | null): Buffer | null {
  if (coverCache.size >= CACHE_LIMIT) {
    const oldest = coverCache.keys().next().value
    if (oldest !== undefined) coverCache.delete(oldest)
  }
  coverCache.set(key, value)
  return value
}

function readAt(fd: number, position: number, length: number): Buffer | null {
  if (length < 0 || position < 0) return null
  if (length === 0) return Buffer.alloc(0)
  const buf = Buffer.alloc(length)
  const got = readSync(fd, buf, 0, length, position)
  if (got !== length) return null
  return buf
}

/** Small JPEG from the audio file, or null when the file has no cover. */
export function readCoverJpeg(filePath: string): Buffer | null {
  let size = 0
  let mtimeMs = 0
  try {
    const stat = statSync(filePath)
    size = stat.size
    mtimeMs = stat.mtimeMs
  } catch {
    return null
  }
  const key = `${filePath}\0${mtimeMs}\0${size}`
  const cached = coverCache.get(key)
  if (cached !== undefined) {
    coverCache.delete(key)
    coverCache.set(key, cached)
    return cached
  }
  let fd: number
  try {
    fd = openSync(filePath, 'r')
  } catch {
    return null
  }
  try {
    const picture = extractFromReader(size, (position, length) => readAt(fd, position, length))
    return remember(key, picture ? toCoverJpeg(picture, shrinkJpegWithFfmpeg) : null)
  } finally {
    closeSync(fd)
  }
}
