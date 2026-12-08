import { useEffect, useMemo, useRef } from 'react'
import changelogMarkdown from '../../CHANGELOG.md?raw'
import { REPO_URL } from '../config/credits'
import { he } from '../i18n/he'
import { parseChangelog, parseInline } from '../release-notes/changelog'

type Props = {
  open: boolean
  currentVersion: string
  onClose: () => void
}

function Inline({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((part, i) => {
        switch (part.type) {
          case 'code':
            return <code key={i}>{part.text}</code>
          case 'strong':
            return <strong key={i}>{part.text}</strong>
          case 'link':
            return (
              <a key={i} href={part.href} target="_blank" rel="noreferrer">
                {part.text}
              </a>
            )
          default:
            return <span key={i}>{part.text}</span>
        }
      })}
    </>
  )
}

function formatDate(date?: string): string | undefined {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return date
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('he-IL', { dateStyle: 'long' }).format(new Date(y, m - 1, d))
}

/** חלונית "מה חדש" עם ה-release notes מתוך CHANGELOG.md (DESIGN §10). */
export function ReleaseNotesDialog({ open, currentVersion, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const releases = useMemo(() => parseChangelog(changelogMarkdown), [])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      className="release-notes"
      aria-labelledby="release-notes-title"
      onClose={onClose}
      onClick={(event) => {
        // לחיצה על הרקע סוגרת
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="release-notes-inner">
        <header className="release-notes-header">
          <h2 id="release-notes-title">{he.releaseNotes.title}</h2>
          <button
            type="button"
            className="icon-button"
            aria-label={he.releaseNotes.close}
            onClick={onClose}
          >
            ✕
          </button>
        </header>

        <div className="release-notes-body">
          {releases.length === 0 && <p>{he.releaseNotes.empty}</p>}
          {releases.map((release) => (
            <article key={release.version} className="release">
              <h3>
                <span>{he.footer.version(release.version)}</span>
                {release.version === currentVersion && (
                  <span className="badge">{he.releaseNotes.current}</span>
                )}
              </h3>
              {release.date && <p className="release-date">{formatDate(release.date)}</p>}
              {release.sections.map((section, i) => (
                <section key={i}>
                  {section.title && <h4>{section.title}</h4>}
                  <ul>
                    {section.items.map((item, j) => (
                      <li key={j}>
                        <Inline text={item} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </article>
          ))}
        </div>

        <footer className="release-notes-footer">
          <a href={`${REPO_URL}/releases`} target="_blank" rel="noreferrer">
            {he.releaseNotes.viewOnGitHub}
          </a>
        </footer>
      </div>
    </dialog>
  )
}
