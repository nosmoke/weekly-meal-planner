// מדפיס את הקטע של גרסה מסוימת מתוך CHANGELOG.md, לשימוש כגוף ה-GitHub Release.
// שימוש: node scripts/release-notes.mjs 0.1.0
import { readFileSync } from 'node:fs'

const version = process.argv[2]
if (!version) {
  console.error('Usage: node scripts/release-notes.mjs <version>')
  process.exit(1)
}

const lines = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8').split('\n')
const start = lines.findIndex((line) => line.startsWith(`## [${version}]`))
if (start === -1) {
  console.error(`CHANGELOG.md has no section for version ${version}`)
  process.exit(1)
}
const rest = lines.slice(start + 1)
const end = rest.findIndex((line) => line.startsWith('## '))
const notes = (end === -1 ? rest : rest.slice(0, end)).join('\n').trim()
if (!notes) {
  console.error(`CHANGELOG.md section for version ${version} is empty`)
  process.exit(1)
}
console.log(notes)
