import {
  MAX_DOWNLOAD_HISTORY,
  attachJobId,
  downloadStatusLabel,
  ensureJobDownload,
  finishDownload,
  readDownloadHistory,
  startDownload,
  type DownloadHistoryEntry
} from '../src/downloadHistory'

function row(id: string, url = 'https://youtu.be/a'): DownloadHistoryEntry {
  return {
    id,
    url,
    startedAt: 1,
    status: 'done',
    message: 'Saved 1 track(s).',
    titles: ['Snowman']
  }
}

test('a new row is first and has status Working', () => {
  const next = startDownload([row('old')], {
    id: 'local-2',
    url: 'https://soundcloud.com/a/b',
    startedAt: 20
  })
  expect(next[0]).toEqual({
    id: 'local-2',
    url: 'https://soundcloud.com/a/b',
    startedAt: 20,
    status: 'running',
    message: 'Downloading...',
    titles: []
  })
  expect(next.map((item) => item.id)).toEqual(['local-2', 'old'])
})

test('finish updates that row and keeps the other rows', () => {
  const started = startDownload([row('old')], {
    id: 'local-2',
    url: 'https://soundcloud.com/a/b',
    startedAt: 20
  })
  const done = finishDownload(started, 'local-2', {
    status: 'done',
    message: 'Saved 1 track(s). 1 synced to the home server.',
    titles: ['Snowman'],
    endedAt: 30
  })
  expect(done[0]).toEqual({
    id: 'local-2',
    url: 'https://soundcloud.com/a/b',
    startedAt: 20,
    endedAt: 30,
    status: 'done',
    message: 'Saved 1 track(s). 1 synced to the home server.',
    titles: ['Snowman']
  })
  expect(done[1]).toEqual(row('old'))
})

test('a failed row stores the error text', () => {
  const started = startDownload([], {
    id: 'local-3',
    url: 'https://youtu.be/x',
    startedAt: 5
  })
  const failed = finishDownload(started, 'local-3', {
    status: 'failed',
    message: 'offline',
    titles: [],
    endedAt: 9
  })
  expect(failed[0]?.status).toBe('failed')
  expect(failed[0]?.message).toBe('offline')
  expect(downloadStatusLabel('failed')).toBe('Failed')
  expect(downloadStatusLabel('running')).toBe('Working')
  expect(downloadStatusLabel('done')).toBe('Done')
})

test('the list stops at 50 rows', () => {
  let list: DownloadHistoryEntry[] = []
  for (let index = 0; index < MAX_DOWNLOAD_HISTORY + 3; index += 1) {
    list = startDownload(list, {
      id: `id-${index}`,
      url: `https://youtu.be/${index}`,
      startedAt: index
    })
  }
  expect(list).toHaveLength(MAX_DOWNLOAD_HISTORY)
  expect(list[0]?.id).toBe(`id-${MAX_DOWNLOAD_HISTORY + 2}`)
  expect(list[list.length - 1]?.id).toBe('id-3')
})

test('missing or damaged saved data becomes an empty list', () => {
  expect(readDownloadHistory(undefined)).toEqual([])
  expect(readDownloadHistory('nope')).toEqual([])
  expect(readDownloadHistory([{ id: '', url: 'https://youtu.be/a' }])).toEqual([])
  expect(
    readDownloadHistory([
      {
        id: 'keep',
        url: 'https://youtu.be/a',
        startedAt: 4,
        status: 'done',
        message: 'Saved 1 track(s).',
        titles: ['Snowman', 2]
      }
    ])
  ).toEqual([
    {
      id: 'keep',
      url: 'https://youtu.be/a',
      startedAt: 4,
      status: 'done',
      message: 'Saved 1 track(s).',
      titles: ['Snowman']
    }
  ])
})

test('a home-server job id replaces the local id', () => {
  const started = startDownload([], {
    id: 'local-9',
    url: 'https://youtu.be/abc',
    startedAt: 8
  })
  expect(attachJobId(started, 'local-9', 'job-run')[0]?.id).toBe('job-run')
})

test('a resumed job reuses a Working row with the same link', () => {
  const started = startDownload([], {
    id: 'local-9',
    url: 'https://youtu.be/abc',
    startedAt: 8
  })
  const ready = ensureJobDownload(started, {
    id: 'job-run',
    url: 'https://youtu.be/abc',
    startedAt: 8
  })
  expect(ready).toHaveLength(1)
  expect(ready[0]?.id).toBe('job-run')
  expect(ready[0]?.status).toBe('running')
})
