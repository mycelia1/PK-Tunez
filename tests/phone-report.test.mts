import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { listPhoneReports, writePhoneReport } from '../src/main/phoneReports.ts'

test('a phone report keeps its title and text on disk', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pk-tunez-reports-'))
  const saved = writePhoneReport(dir, 'HTTP 403 from YouTube\nextractor failed', 1_700_000_000_000)
  const listed = listPhoneReports(dir)
  assert.equal(listed.length, 1)
  assert.equal(listed[0].fileName, saved.fileName)
  assert.equal(listed[0].title, 'HTTP 403 from YouTube')
  assert.match(listed[0].body, /extractor failed/)
  rmSync(dir, { recursive: true, force: true })
})
