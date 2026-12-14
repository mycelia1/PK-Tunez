/// <reference types="node" />
import { readFileSync } from 'fs'
import { join } from 'path'
import { inflateSync } from 'zlib'

const resDir = join(__dirname, '../android/app/src/main/res')
const cream = [248, 224, 180]

const densities = [
  { bucket: 'mdpi', scale: 1 },
  { bucket: 'hdpi', scale: 1.5 },
  { bucket: 'xhdpi', scale: 2 },
  { bucket: 'xxhdpi', scale: 3 },
  { bucket: 'xxxhdpi', scale: 4 },
]

type Raster = {
  width: number
  height: number
  pixels: Uint8Array
}

function paeth(left: number, up: number, upLeft: number) {
  const estimate = left + up - upLeft
  const leftDelta = Math.abs(estimate - left)
  const upDelta = Math.abs(estimate - up)
  const upLeftDelta = Math.abs(estimate - upLeft)
  if (leftDelta <= upDelta && leftDelta <= upLeftDelta) return left
  if (upDelta <= upLeftDelta) return up
  return upLeft
}

function readPng(filePath: string): Raster {
  const file = readFileSync(filePath)
  const signature = [137, 80, 78, 71, 13, 10, 26, 10]
  signature.forEach((byte, index) => {
    if (file[index] !== byte) throw new Error(`Not a PNG: ${filePath}`)
  })

  let offset = 8
  let width = 0
  let height = 0
  let colorType = -1
  const parts: Buffer[] = []
  while (offset + 8 <= file.length) {
    const length = file.readUInt32BE(offset)
    const type = file.toString('ascii', offset + 4, offset + 8)
    const data = file.subarray(offset + 8, offset + 8 + length)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      const bitDepth = data[8]
      colorType = data[9]
      const interlace = data[12]
      if (
        bitDepth !== 8 ||
        interlace !== 0 ||
        (colorType !== 2 && colorType !== 6)
      ) {
        throw new Error(`Unsupported PNG: ${filePath}`)
      }
    } else if (type === 'IDAT') {
      parts.push(data)
    } else if (type === 'IEND') {
      break
    }
    offset += 12 + length
  }

  const channels = colorType === 6 ? 4 : 3
  const stride = width * channels
  const raw = inflateSync(Buffer.concat(parts))
  if (raw.length !== height * (stride + 1)) {
    throw new Error(`Bad PNG data: ${filePath}`)
  }

  const pixels = new Uint8Array(width * height * 4)
  const previous = new Uint8Array(stride)
  const row = new Uint8Array(stride)
  let source = 0
  for (let y = 0; y < height; y++) {
    const filter = raw[source]
    source += 1
    for (let index = 0; index < stride; index++) {
      row[index] = raw[source + index]
    }
    source += stride
    for (let index = 0; index < stride; index++) {
      const left = index >= channels ? row[index - channels] : 0
      const up = previous[index]
      const upLeft = index >= channels ? previous[index - channels] : 0
      let value = row[index]
      if (filter === 1) value += left
      else if (filter === 2) value += up
      else if (filter === 3) value += Math.floor((left + up) / 2)
      else if (filter === 4) value += paeth(left, up, upLeft)
      else if (filter !== 0) throw new Error(`Bad PNG filter ${filter}`)
      row[index] = value % 256
    }
    for (let x = 0; x < width; x++) {
      const from = x * channels
      const to = (y * width + x) * 4
      pixels[to] = row[from]
      pixels[to + 1] = row[from + 1]
      pixels[to + 2] = row[from + 2]
      pixels[to + 3] = channels === 4 ? row[from + 3] : 255
    }
    previous.set(row)
  }

  return { width, height, pixels }
}

function pixel(raster: Raster, x: number, y: number) {
  const index = (y * raster.width + x) * 4
  return [
    raster.pixels[index],
    raster.pixels[index + 1],
    raster.pixels[index + 2],
    raster.pixels[index + 3],
  ]
}

function isCream(sample: number[]) {
  return (
    sample[0] === cream[0] && sample[1] === cream[1] && sample[2] === cream[2]
  )
}

function contentRadius(raster: Raster) {
  const centerX = raster.width / 2
  const centerY = raster.height / 2
  let max = 0
  for (let y = 0; y < raster.height; y++) {
    for (let x = 0; x < raster.width; x++) {
      const sample = pixel(raster, x, y)
      if (sample[3] < 16 || isCream(sample)) continue
      const distance = Math.hypot(x + 0.5 - centerX, y + 0.5 - centerY)
      if (distance > max) max = distance
    }
  }
  return max
}

function hasOrangeHeart(raster: Raster) {
  const x0 = Math.floor(raster.width * 0.3)
  const x1 = Math.ceil(raster.width * 0.7)
  const y0 = Math.floor(raster.height * 0.3)
  const y1 = Math.ceil(raster.height * 0.7)
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const sample = pixel(raster, x, y)
      if (sample[3] < 200) continue
      if (
        sample[0] > 200 &&
        sample[1] < 180 &&
        sample[2] < 60 &&
        sample[0] > sample[1] + 40
      ) {
        return true
      }
    }
  }
  return false
}

function expectGlobeInsideSafeZone(raster: Raster, side: number) {
  expect(raster.width).toBe(side)
  expect(raster.height).toBe(side)
  const safeRadius = (side * 66) / 108 / 2
  const radius = contentRadius(raster)
  expect(radius).toBeLessThanOrEqual(safeRadius + 0.75)
  expect(radius).toBeGreaterThanOrEqual(safeRadius - 1.5)
  expect(hasOrangeHeart(raster)).toBe(true)
}

test('keeps the launcher name PK-Tunez', () => {
  const manifest = readFileSync(
    join(__dirname, '../android/app/src/main/AndroidManifest.xml'),
    'utf8',
  )
  const labels = [...manifest.matchAll(/android:label="([^"]*)"/g)].map(
    match => match[1],
  )
  expect(labels).toEqual(['@string/app_name', '@string/app_name'])
  expect(manifest).toContain('android:icon="@mipmap/ic_launcher"')
  expect(manifest).toContain('android:roundIcon="@mipmap/ic_launcher_round"')

  const strings = readFileSync(join(resDir, 'values/strings.xml'), 'utf8')
  expect(strings).toContain('<string name="app_name">PK-Tunez</string>')
})

test('uses a cream background for Android 8 adaptive icons', () => {
  const colors = readFileSync(join(resDir, 'values/colors.xml'), 'utf8')
  expect(colors).toContain(
    '<color name="ic_launcher_background">#F8E0B4</color>',
  )

  for (const name of ['ic_launcher.xml', 'ic_launcher_round.xml']) {
    const xml = readFileSync(join(resDir, 'mipmap-anydpi-v26', name), 'utf8')
    expect(xml).toContain('<adaptive-icon')
    expect(xml).toContain(
      'android:drawable="@color/ic_launcher_background"',
    )
    expect(xml).toContain('android:drawable="@mipmap/ic_launcher_foreground"')
  }
})

test.each(densities)(
  'places the globe in the safe zone for $bucket',
  ({ bucket, scale }) => {
    const folder = join(resDir, `mipmap-${bucket}`)
    const foreground = readPng(join(folder, 'ic_launcher_foreground.png'))
    const square = readPng(join(folder, 'ic_launcher.png'))
    const round = readPng(join(folder, 'ic_launcher_round.png'))

    expectGlobeInsideSafeZone(foreground, 108 * scale)
    expectGlobeInsideSafeZone(square, 48 * scale)
    expectGlobeInsideSafeZone(round, 48 * scale)

    expect(pixel(foreground, 0, 0)[3]).toBe(0)
    expect(pixel(square, 0, 0)).toEqual([248, 224, 180, 255])
    expect(pixel(round, 0, 0)[3]).toBe(0)
    expect(pixel(round, round.width - 1, 0)[3]).toBe(0)
    expect(pixel(round, Math.floor(round.width / 2), 1).slice(0, 3)).toEqual([
      248, 224, 180,
    ])
  },
)
