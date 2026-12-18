import { clampPagerOffset, nextTab, pagerOffset, settlePager } from '../src/navigation/tabSwipe'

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

test('the pager parks each tab on a full page', () => {
  expect(pagerOffset(0, 400)).toBe(0)
  expect(pagerOffset(2, 400)).toBe(-800)
  expect(pagerOffset(1, 0)).toBe(0)
})

test('a drag stays between the first and last tab', () => {
  expect(clampPagerOffset(40, 400, 4)).toBe(0)
  expect(clampPagerOffset(-400, 400, 4)).toBe(-400)
  expect(clampPagerOffset(-2000, 400, 4)).toBe(-1200)
})

test('a release follows the swipe choice', () => {
  expect(settlePager('Get', -80, 120, 0, 390)).toEqual({ name: 'Phone', offset: -390 })
  expect(settlePager('Get', -10, 120, 0, 390)).toEqual({ name: 'Get', offset: 0 })
  expect(settlePager('Library', -80, 8, 0, 390)).toEqual({ name: 'Library', offset: -780 })
})

