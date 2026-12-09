import { describe, expect, it } from 'vitest'
import { actionFor, emitShortcut, onShortcut, takePending } from './shortcuts'
import { snapshotOf } from './undo'

const key = (code: string, extra: Partial<Parameters<typeof actionFor>[0]> = {}) => ({
  key: '',
  code,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...extra,
})

describe('actionFor', () => {
  it('maps keys by position, so a Hebrew keyboard works too', () => {
    expect(actionFor(key('KeyT', { key: 'א' }))).toBe('today')
    expect(actionFor(key('KeyR', { key: 'ר' }))).toBe('recommend')
    expect(actionFor(key('Slash', { key: '.' }))).toBe('search')
    expect(actionFor(key('Slash', { key: '?', shiftKey: true }))).toBe('help')
    expect(actionFor(key('ArrowRight'))).toBe('prevWeek')
    expect(actionFor(key('ArrowLeft'))).toBe('nextWeek')
  })

  it('undoes only with Ctrl or Cmd, and ignores other modifiers', () => {
    expect(actionFor(key('KeyZ', { ctrlKey: true }))).toBe('undo')
    expect(actionFor(key('KeyZ', { metaKey: true }))).toBe('undo')
    expect(actionFor(key('KeyZ', { ctrlKey: true, shiftKey: true }))).toBeUndefined()
    expect(actionFor(key('KeyZ'))).toBeUndefined()
    expect(actionFor(key('KeyT', { ctrlKey: true }))).toBeUndefined()
    expect(actionFor(key('KeyT', { altKey: true }))).toBeUndefined()
  })
})

describe('emitShortcut', () => {
  it('keeps an action nobody handled for the next screen', () => {
    emitShortcut('recommend')
    const off = onShortcut(() => true)
    expect(takePending('today')).toBeUndefined()
    expect(takePending('recommend')).toBe('recommend')
    expect(takePending('recommend')).toBeUndefined()
    emitShortcut('today')
    expect(takePending('today')).toBeUndefined()
    off()
  })
})

describe('snapshotOf', () => {
  it('keeps the meals that were there, and empty days as empty', () => {
    const meals = { lunch: { items: [], diners: 2, source: 'manual' as const } }
    expect(snapshotOf([{ date: '2026-12-09', meals }], ['2026-12-09', '2026-12-10'])).toEqual([
      { to: '2026-12-09', meals },
      { to: '2026-12-10', meals: {} },
    ])
  })
})
