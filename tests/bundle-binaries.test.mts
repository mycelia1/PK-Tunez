import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function read(relativePath: string): string {
  return readFileSync(join(root, relativePath), 'utf8')
}

test('Windows and macOS bundlers pin the same ffmpeg-static release', () => {
  const win = read('scripts/bundle-binaries/bundle-win.ps1')
  const mac = read('scripts/bundle-binaries/bundle-mac.sh')

  assert.match(win, /\$ffmpegTag = 'b6\.1\.1'/)
  assert.match(mac, /FFMPEG_TAG="b6\.1\.1"/)
  assert.match(win, /eugeneware\/ffmpeg-static/)
  assert.match(mac, /eugeneware\/ffmpeg-static/)
  assert.match(win, /ffmpeg-win32-x64\.gz/)
  assert.match(mac, /ffmpeg-darwin-arm64\.gz/)
  assert.match(mac, /ffmpeg-darwin-x64\.gz/)
})

test('Windows bundler retries downloads and smoke-tests ffmpeg.exe', () => {
  const win = read('scripts/bundle-binaries/bundle-win.ps1')

  assert.match(win, /curl\.exe -fsSL --retry 5 --retry-delay 2 --retry-all-errors/)
  assert.match(win, /Save-RemoteFile \$ffmpegUrl \$ffmpegGz/)
  assert.match(win, /Save-RemoteFile \$denoUrl \$denoZip/)
  assert.match(win, /\$ffmpegUrl = "https:\/\/github\.com\/eugeneware\/ffmpeg-static\/releases\/download\/\$ffmpegTag\/\$ffmpegAsset"/)
  assert.match(win, /ffmpeg\.exe -version/)
})
