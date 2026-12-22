import {
  joinRefreshMessage,
  missingJobTracks,
  pickResumeJob,
  TAB_REFRESH,
  versionMismatchMessage
} from '../src/pullRefresh'
import type { ServerJobView } from '../../src/shared/serverProtocol'

const running: ServerJobView = {
  id: 'job-run',
  url: 'https://youtu.be/abc',
  status: 'running',
  message: 'Downloading on the home server.',
  startedAt: 1
}

const done: ServerJobView = {
  id: 'job-done',
  url: 'https://youtu.be/abc',
  status: 'done',
  message: 'Download finished.',
  startedAt: 1,
  trackIds: ['abc', 'def']
}

test('each tab lists its pull-down actions', () => {
  expect(TAB_REFRESH.Phone).toEqual(['reconnect', 'rescan', 'retry'])
  expect(TAB_REFRESH.Library).toEqual(['reconnect', 'reload', 'art'])
  expect(TAB_REFRESH.Mix).toEqual(['reconnect', 'mixes', 'art'])
  expect(TAB_REFRESH.Get).toEqual(['reconnect', 'jobs'])
})

test('a version mismatch names both builds', () => {
  expect(versionMismatchMessage('1.2.0-beta.9', '1.2.0-beta.10')).toBe(
    'Home server is 1.2.0-beta.9. This phone app is 1.2.0-beta.10.'
  )
  expect(versionMismatchMessage('1.2.0-beta.10', '1.2.0-beta.10')).toBeNull()
  expect(versionMismatchMessage('', '1.2.0-beta.10')).toBeNull()
})

test('resume uses the stored job before a running job on the list', () => {
  expect(pickResumeJob({ stored: done, jobs: [running] })?.id).toBe('job-done')
  expect(pickResumeJob({ stored: null, jobs: [done, running] })?.id).toBe('job-run')
  expect(pickResumeJob({ stored: null, jobs: [done] })).toBeNull()
})

test('a finished job lists tracks that are not on the phone', () => {
  expect(missingJobTracks(done, ['abc'])).toEqual(['def'])
  expect(missingJobTracks(done, ['abc', 'def'])).toEqual([])
})

test('the header keeps the version note under the refresh text', () => {
  expect(joinRefreshMessage('Updated mixes.', 'Home server is 1. This phone app is 2.')).toBe(
    'Updated mixes.\nHome server is 1. This phone app is 2.'
  )
  expect(joinRefreshMessage('Updated mixes.', null)).toBe('Updated mixes.')
})
