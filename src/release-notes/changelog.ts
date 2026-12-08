/** פענוח CHANGELOG.md (פורמט Keep a Changelog) לרשימת גרסאות, לחלונית "מה חדש". */
export type ReleaseSection = { title: string; items: string[] }
export type Release = { version: string; date?: string; sections: ReleaseSection[] }

const VERSION_HEADING = /^## \[([^\]]+)\](?:\s*-\s*(\S+))?/

export function parseChangelog(markdown: string): Release[] {
  const releases: Release[] = []
  let release: Release | undefined
  let section: ReleaseSection | undefined

  for (const rawLine of markdown.split('\n')) {
    const line = rawLine.trimEnd()
    const heading = VERSION_HEADING.exec(line)
    if (heading) {
      release = { version: heading[1], date: heading[2], sections: [] }
      section = undefined
      releases.push(release)
      continue
    }
    if (!release) continue
    if (line.startsWith('### ')) {
      section = { title: line.slice(4).trim(), items: [] }
      release.sections.push(section)
      continue
    }
    const item = /^[-*]\s+(.*)$/.exec(line)
    if (item) {
      if (!section) {
        section = { title: '', items: [] }
        release.sections.push(section)
      }
      section.items.push(item[1])
    } else if (line && section?.items.length && /^\s+\S/.test(rawLine)) {
      // המשך של פריט שנשבר לשורה הבאה
      section.items[section.items.length - 1] += ` ${line.trim()}`
    }
  }

  return releases.filter(
    (r) => r.version !== 'Unreleased' && r.sections.some((s) => s.items.length > 0),
  )
}

export type InlinePart =
  | { type: 'text'; text: string }
  | { type: 'code'; text: string }
  | { type: 'strong'; text: string }
  | { type: 'link'; text: string; href: string }

const INLINE = /`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g

/** מפרק טקסט עם markdown בסיסי (קוד, הדגשה, קישור) לחלקים. */
export function parseInline(text: string): InlinePart[] {
  const parts: InlinePart[] = []
  let last = 0
  for (const match of text.matchAll(INLINE)) {
    const index = match.index ?? 0
    if (index > last) parts.push({ type: 'text', text: text.slice(last, index) })
    if (match[1] !== undefined) parts.push({ type: 'code', text: match[1] })
    else if (match[2] !== undefined) parts.push({ type: 'strong', text: match[2] })
    else parts.push({ type: 'link', text: match[3], href: match[4] })
    last = index + match[0].length
  }
  if (last < text.length) parts.push({ type: 'text', text: text.slice(last) })
  return parts
}
