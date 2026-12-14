import { execFileSync } from 'child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

const script = join(__dirname, '..', 'scripts', 'package-unsigned-ipa.sh')
const workflow = join(__dirname, '..', '..', '.github', 'workflows', 'mobile-build.yml')

function run(args: string[]) {
  return execFileSync('sh', [script, ...args], { encoding: 'utf8' })
}

test('packs an unsigned app as Payload/PKTunez.app', () => {
  const root = mkdtempSync(join(tmpdir(), 'pktunez-ipa-'))
  try {
    const app = join(root, 'PKTunez.app')
    mkdirSync(join(app, 'Frameworks'), { recursive: true })
    writeFileSync(join(app, 'Info.plist'), 'PK-Tunez', 'utf8')
    symlinkSync('../Info.plist', join(app, 'Frameworks', 'Info.plist'))
    const ipa = join(root, 'out', 'PK-Tunez-iOS-unsigned.ipa')
    run([app, ipa])
    const listing = execFileSync(
      'python3',
      [
        '-c',
        [
          'import sys, zipfile',
          'archive = zipfile.ZipFile(sys.argv[1])',
          'print("\\n".join(archive.namelist()))',
          'print("---")',
          'print(archive.read("Payload/PKTunez.app/Info.plist").decode("utf8"))',
          'print("---")',
          'print(archive.read("Payload/PKTunez.app/Frameworks/Info.plist").decode("utf8"))'
        ].join('\n'),
        ipa
      ],
      { encoding: 'utf8' }
    )
    expect(listing).toContain('Payload/PKTunez.app/Info.plist')
    expect(listing).toContain('Payload/PKTunez.app/Frameworks/Info.plist')
    expect(listing).not.toContain(root)
    expect(listing.split('---')[1]).toContain('PK-Tunez')
    expect(listing.split('---')[2]).toContain('PK-Tunez')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('stops when the app folder is missing', () => {
  const root = mkdtempSync(join(tmpdir(), 'pktunez-ipa-missing-'))
  try {
    expect(() => run([join(root, 'Missing.app'), join(root, 'out.ipa')])).toThrow()
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('the device job uploads an unsigned Release ipa and does not publish a release', () => {
  const yml = readFileSync(workflow, 'utf8')
  expect(yml).toContain('-sdk iphoneos')
  expect(yml).toContain("-destination 'generic/platform=iOS'")
  expect(yml).toContain('-configuration Release')
  expect(yml).toContain('CODE_SIGNING_ALLOWED=NO')
  expect(yml).toContain('package-unsigned-ipa.sh')
  expect(yml).toContain('name: PK-Tunez-iOS-unsigned')
  expect(yml).not.toContain('action-gh-release')
  expect(yml).not.toMatch(/^[\s-]*tags:/m)
})
