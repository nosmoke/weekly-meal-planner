/**
 * מדיניות הפרטיות נכתבת פעם אחת, ב-public/privacy.html: דף סטטי שנקרא גם בלי JavaScript,
 * בשביל אימות המיתוג ב-Google (DESIGN §9). החלונית באפליקציה מציגה את אותו קטע מתוך הדף.
 */
const START = /<!--\s*policy:start\b[^>]*-->/
const END = /<!--\s*policy:end\s*-->/

/** הקטע שבין הסימונים policy:start ו-policy:end. */
export function extractPolicy(html: string): string {
  const start = START.exec(html)
  const end = END.exec(html)
  if (!start || !end || end.index < start.index) {
    throw new Error('privacy.html is missing the policy:start / policy:end markers')
  }
  return html.slice(start.index + start[0].length, end.index).trim()
}
