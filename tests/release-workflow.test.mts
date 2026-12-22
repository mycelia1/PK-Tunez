import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const workflow = readFileSync(join(root, '.github/workflows/release.yml'), 'utf8').replace(/\r\n/g, '\n')

function jobBlock(jobId: string): string {
  const marker = `\n  ${jobId}:\n`
  const start = workflow.indexOf(marker)
  assert.notEqual(start, -1, `missing job ${jobId}`)
  const from = start + 1
  const next = workflow.slice(from + marker.length - 1).search(/\n  [a-z0-9-]+:\n/)
  return next === -1 ? workflow.slice(from) : workflow.slice(from, from + marker.length - 1 + next)
}

function jobIf(jobId: string): string {
  const match = jobBlock(jobId).match(/^\s+if:\s*(.+)$/m)
  assert.ok(match, `missing if for ${jobId}`)
  return match[1].trim()
}

const installerJobs = [
  { id: 'build-win', input: 'inputs.build-win', filter: 'needs.filter.outputs.desktop' },
  { id: 'build-mac-arm64', input: 'inputs.build-mac-arm64', filter: 'needs.filter.outputs.desktop' },
  { id: 'build-mac-x64', input: 'inputs.build-mac-x64', filter: 'needs.filter.outputs.desktop' },
  { id: 'build-android', input: 'inputs.build-android', filter: 'needs.filter.outputs.android' }
] as const

test('a v* tag push always starts all four installer jobs', () => {
  assert.match(workflow, /push:\s*\n\s+tags:\s*\n\s+- 'v\*'/)
  for (const job of installerJobs) {
    const condition = jobIf(job.id)
    assert.match(
      condition,
      /^github\.event_name == 'push' \|\|/,
      `${job.id} must start on every tag push`
    )
    assert.equal(
      condition.includes(`${job.filter} == 'true' && github.event_name == 'push'`),
      false,
      `${job.id} must not gate a tag push on the path filter`
    )
  }
})

test('workflow_dispatch still uses the build inputs and path filters', () => {
  assert.match(workflow, /workflow_dispatch:/)
  for (const job of installerJobs) {
    const condition = jobIf(job.id)
    assert.match(condition, /github\.event_name == 'workflow_dispatch'/)
    assert.match(condition, new RegExp(job.input.replace('.', '\\.')))
    assert.match(condition, new RegExp(`${job.filter.replaceAll('.', '\\.')} == 'true'`))
  }
})
