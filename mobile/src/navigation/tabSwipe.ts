import type { TabParamList } from './types'

export const TAB_ORDER = ['Get', 'Phone', 'Library', 'Mix'] as const satisfies ReadonlyArray<keyof TabParamList>

export const TAB_SWIPE_EDGE_PX = 32
export const TAB_SWIPE_DISTANCE_PX = 48
const TAB_SWIPE_FLICK_PX_PER_S = 800

export type TabName = (typeof TAB_ORDER)[number]

/** Next tab for a horizontal swipe. A left swipe moves forward. A start at the left edge stays put so the drawer can open. */
export function nextTab(current: TabName, translationX: number, startX: number, velocityX = 0): TabName | null {
  if (startX < TAB_SWIPE_EDGE_PX) return null
  const distance = Math.abs(translationX)
  const speed = Math.abs(velocityX)
  if (distance < TAB_SWIPE_DISTANCE_PX && speed < TAB_SWIPE_FLICK_PX_PER_S) return null
  const index = TAB_ORDER.indexOf(current)
  if (index < 0) return null
  const movingLeft = translationX < 0 || (translationX === 0 && velocityX < 0)
  const nextIndex = movingLeft ? index + 1 : index - 1
  return TAB_ORDER[nextIndex] ?? null
}

export function isTabName(name: string): name is TabName {
  return (TAB_ORDER as readonly string[]).includes(name)
}

/** Horizontal offset that parks this tab on the screen. */
export function pagerOffset(index: number, width: number): number {
  if (width <= 0 || index <= 0) return 0
  return -index * width
}

/** Keeps a drag inside the first and last tab. */
export function clampPagerOffset(offset: number, width: number, count: number): number {
  if (width <= 0 || count <= 1) return 0
  const min = -(count - 1) * width
  return Math.min(0, Math.max(min, offset))
}

/** The tab and offset after the finger lifts. A short drag returns to the current tab. */
export function settlePager(
  current: TabName,
  translationX: number,
  startX: number,
  velocityX: number,
  width: number
): { name: TabName; offset: number } {
  const next = nextTab(current, translationX, startX, velocityX) ?? current
  return { name: next, offset: pagerOffset(TAB_ORDER.indexOf(next), width) }
}

