import { describe, expect, it } from 'vitest'
import page from '../../public/privacy.html?raw'
import { extractPolicy } from './policy'

describe('extractPolicy', () => {
  it('takes the policy body from the static privacy page', () => {
    const policy = extractPolicy(page)
    expect(policy).toContain('<h2>מחיקת מידע</h2>')
    expect(policy).toContain('עודכן לאחרונה')
    // בלי הכותרת הראשית ובלי הקישור חזרה, שמתאימים רק לדף הנפרד
    expect(policy).not.toContain('<h1>')
    expect(policy).not.toContain('חזרה לאפליקציה')
    expect(policy).not.toMatch(/<script/i)
  })

  it('fails loudly when the markers are missing', () => {
    expect(() => extractPolicy('<main><p>x</p></main>')).toThrow(/markers/)
  })
})
