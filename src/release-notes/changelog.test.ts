import { describe, expect, it } from 'vitest'
import { parseChangelog, parseInline } from './changelog'

const SAMPLE = `# יומן שינויים

הקדמה.

## [Unreleased]

## [0.2.0] - 2027-01-10

### נוסף

- פיצ'ר חדש
  שממשיך בשורה הבאה.

### תוקן

- באג

## [0.1.0] - 2026-12-08

### נוסף

- התחלה
`

describe('parseChangelog', () => {
  it('returns released versions, newest first, without an empty Unreleased', () => {
    const releases = parseChangelog(SAMPLE)
    expect(releases.map((r) => r.version)).toEqual(['0.2.0', '0.1.0'])
    expect(releases[0].date).toBe('2027-01-10')
    expect(releases[0].sections).toEqual([
      { title: 'נוסף', items: ["פיצ'ר חדש שממשיך בשורה הבאה."] },
      { title: 'תוקן', items: ['באג'] },
    ])
  })

  it('keeps Unreleased out even when it has items', () => {
    const releases = parseChangelog('## [Unreleased]\n\n### נוסף\n\n- טיוטה\n')
    expect(releases).toEqual([])
  })
})

describe('parseInline', () => {
  it('splits code, bold and links', () => {
    expect(parseInline('ראו `x` ו-**חשוב** ב-[קישור](https://example.com).')).toEqual([
      { type: 'text', text: 'ראו ' },
      { type: 'code', text: 'x' },
      { type: 'text', text: ' ו-' },
      { type: 'strong', text: 'חשוב' },
      { type: 'text', text: ' ב-' },
      { type: 'link', text: 'קישור', href: 'https://example.com' },
      { type: 'text', text: '.' },
    ])
  })
})
