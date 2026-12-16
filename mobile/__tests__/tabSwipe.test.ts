import { nextTab } from '../src/navigation/tabSwipe'

test('a left swipe moves to the next tab', () => {
  expect(nextTab('Get', -80, 120)).toBe('Phone')
  expect(nextTab('Phone', -80, 120)).toBe('Library')
  expect(nextTab('Library', -80, 120)).toBe('Mix')
  expect(nextTab('Mix', -80, 120)).toBeNull()
})

test('a right swipe moves to the previous tab', () => {
  expect(nextTab('Mix', 80, 120)).toBe('Library')
  expect(nextTab('Get', 80, 120)).toBeNull()
})

test('a swipe that starts at the left edge does not change tabs', () => {
  expect(nextTab('Library', -80, 8)).toBeNull()
  expect(nextTab('Library', 80, 8)).toBeNull()
})

test('a short drag does not change tabs', () => {
  expect(nextTab('Phone', -12, 120, 100)).toBeNull()
})

test('a fast flick changes tabs', () => {
  expect(nextTab('Get', -10, 120, -900)).toBe('Phone')
})
