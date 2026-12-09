import { describe, expect, it } from 'vitest'
import { decodeBase64File, shortcutUrl } from './shortcut'

describe('Paprika shortcut', () => {
  it('builds the address the shortcut opens', () => {
    expect(
      shortcutUrl({ origin: 'https://example.github.io', pathname: '/weekly-meal-planner/' }),
    ).toBe('https://example.github.io/weekly-meal-planner/#/foods/paprika')
  })

  it('decodes Base64 with line breaks and a data: prefix', () => {
    const encoded = btoa('PK\u0003\u0004hello')
    const wrapped = `${encoded.slice(0, 5)}\n${encoded.slice(5)}\r\n`
    for (const text of [encoded, wrapped, `data:application/zip;base64,${encoded}`]) {
      const result = decodeBase64File(text, 1000)
      expect(result.ok && Array.from(result.bytes.slice(0, 4))).toEqual([0x50, 0x4b, 3, 4])
    }
  })

  it('explains empty, invalid and oversized input', () => {
    expect(decodeBase64File('  ', 1000)).toEqual({ ok: false, reason: 'empty' })
    expect(decodeBase64File('שלום עולם', 1000)).toEqual({ ok: false, reason: 'invalid' })
    expect(decodeBase64File('A'.repeat(4000), 1000)).toEqual({ ok: false, reason: 'tooBig' })
  })
})
