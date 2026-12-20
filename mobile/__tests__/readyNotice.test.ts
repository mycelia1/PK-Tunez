import { readyToPlayNotice, shouldPostReadyNotice } from '../src/readyNotice'

test('one named track is ready to play', () => {
  expect(readyToPlayNotice(1, 'Snowman')).toEqual({
    title: 'Ready to play',
    body: 'Snowman is ready to play.'
  })
})

test('a batch uses the track count', () => {
  expect(readyToPlayNotice(3)).toEqual({
    title: 'Ready to play',
    body: '3 tracks are ready to play.'
  })
})

test('a failed or empty download posts nothing', () => {
  expect(readyToPlayNotice(0)).toBeNull()
  expect(readyToPlayNotice(-1, 'Snowman')).toBeNull()
})

test('the ready notice posts only when the app is not open', () => {
  expect(shouldPostReadyNotice('active')).toBe(false)
  expect(shouldPostReadyNotice('background')).toBe(true)
  expect(shouldPostReadyNotice('inactive')).toBe(true)
  expect(shouldPostReadyNotice(null)).toBe(true)
})
