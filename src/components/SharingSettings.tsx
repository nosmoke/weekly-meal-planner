import { useEffect, useState, type FormEvent } from 'react'
import {
  cancelInvite,
  changeMemberRole,
  createInvite,
  isValidEmail,
  joinLink,
  normalizeEmail,
  removeMember,
  subscribeInvites,
  type InviteWithId,
} from '../data/sharing'
import type { Invite, PlannerWithId, Role } from '../data/types'
import { he } from '../i18n/he'
import { SettingsCard } from './SettingsCard'

type Props = {
  uid: string
  displayName: string
  planner: PlannerWithId
  role: Role
}

const ROLE_ORDER: Record<Role, number> = { owner: 0, editor: 1, requester: 2, viewer: 3 }

/** חברים בלוח, הזמנות וקישור הצטרפות (DESIGN §6). רק הבעלים מנהל. */
export function SharingSettings({ uid, displayName, planner, role }: Props) {
  const isOwner = role === 'owner'
  const [confirming, setConfirming] = useState<string>()
  const [failed, setFailed] = useState(false)

  const members = Object.entries(planner.members)
    .map(([memberId, memberRole]) => ({
      uid: memberId,
      role: memberRole,
      name: planner.memberInfo[memberId]?.displayName || planner.memberInfo[memberId]?.email || '',
      email: planner.memberInfo[memberId]?.email ?? '',
    }))
    .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.name.localeCompare(b.name, 'he'))

  const run = async (action: () => Promise<void>) => {
    setFailed(false)
    try {
      await action()
      setConfirming(undefined)
    } catch (error) {
      console.error(error)
      setFailed(true)
    }
  }

  const leave = () =>
    run(async () => {
      await removeMember(planner, uid)
      window.location.hash = '#/'
    })

  return (
    <SettingsCard id="sharing" title={he.sharing.title} className="sharing">
      <p className="muted">{he.sharing.intro}</p>
      <ul className="member-list">
        {members.map((m) => {
          const isMe = m.uid === uid
          return (
            <li key={m.uid}>
              <div className="member-main">
                <strong>
                  {m.name} {isMe && <span className="muted">{he.sharing.me}</span>}
                </strong>
                {m.email && m.email !== m.name && <span className="muted small">{m.email}</span>}
              </div>
              {confirming === m.uid ? (
                <div className="member-actions">
                  <span className="small">
                    {isMe ? he.sharing.confirmLeave : he.sharing.confirmRemove(m.name)}
                  </span>
                  <button
                    type="button"
                    className="button-danger small"
                    onClick={() => (isMe ? leave() : run(() => removeMember(planner, m.uid)))}
                  >
                    {isMe ? he.sharing.yesLeave : he.sharing.yesRemove}
                  </button>
                  <button
                    type="button"
                    className="button-secondary small"
                    onClick={() => setConfirming(undefined)}
                  >
                    {he.sharing.cancel}
                  </button>
                </div>
              ) : (
                <div className="member-actions">
                  {isOwner && m.role !== 'owner' ? (
                    <>
                      <select
                        aria-label={he.sharing.roleOf(m.name)}
                        value={m.role}
                        onChange={(e) =>
                          run(() =>
                            changeMemberRole(planner.id, m.uid, e.target.value as Invite['role']),
                          )
                        }
                      >
                        <option value="editor">{he.planners.roles.editor}</option>
                        <option value="requester">{he.planners.roles.requester}</option>
                        <option value="viewer">{he.planners.roles.viewer}</option>
                      </select>
                      <button
                        type="button"
                        className="button-secondary small"
                        onClick={() => setConfirming(m.uid)}
                      >
                        {he.sharing.remove}
                      </button>
                    </>
                  ) : (
                    <span className="role-badge">{he.planners.roles[m.role]}</span>
                  )}
                  {isMe && m.role !== 'owner' && (
                    <button
                      type="button"
                      className="button-secondary small"
                      onClick={() => setConfirming(m.uid)}
                    >
                      {he.sharing.leave}
                    </button>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {failed && (
        <p className="error" role="alert">
          {he.sharing.error}
        </p>
      )}
      {isOwner && (
        <InviteManager
          key={planner.id}
          uid={uid}
          displayName={displayName}
          planner={planner}
          memberEmails={members.map((m) => m.email.toLowerCase())}
        />
      )}
    </SettingsCard>
  )
}

type InviteManagerProps = {
  uid: string
  displayName: string
  planner: PlannerWithId
  memberEmails: string[]
}

function InviteManager({ uid, displayName, planner, memberEmails }: InviteManagerProps) {
  const [invites, setInvites] = useState<InviteWithId[]>([])
  const [email, setEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<Invite['role']>('editor')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [created, setCreated] = useState<string>()

  useEffect(
    () =>
      subscribeInvites(planner.id, setInvites, (error) => {
        console.error(error)
        setFailed(true)
      }),
    [planner.id],
  )

  const normalized = normalizeEmail(email)
  const emailError =
    normalized === ''
      ? undefined
      : !isValidEmail(normalized)
        ? he.sharing.invalidEmail
        : memberEmails.includes(normalized)
          ? he.sharing.alreadyMember
          : undefined
  const pending = invites.filter((i) => i.status === 'pending')

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!normalized || emailError) return
    setBusy(true)
    setFailed(false)
    try {
      await createInvite(planner, { uid, displayName }, normalized, inviteRole)
      setCreated(normalized)
      setEmail('')
    } catch (error) {
      console.error(error)
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="invites">
      <h4>{he.sharing.inviteTitle}</h4>
      <form className="form" onSubmit={handleSubmit}>
        <fieldset disabled={busy}>
          <div className="invite-fields">
            <label className="field">
              <span>{he.sharing.email}</span>
              <input
                type="email"
                dir="ltr"
                value={email}
                placeholder={he.sharing.emailPlaceholder}
                autoComplete="off"
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(emailError)}
              />
            </label>
            <label className="field">
              <span>{he.sharing.role}</span>
              <select
                aria-label={he.sharing.role}
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as Invite['role'])}
              >
                <option value="editor">{he.planners.roles.editor}</option>
                <option value="requester">{he.planners.roles.requester}</option>
                <option value="viewer">{he.planners.roles.viewer}</option>
              </select>
            </label>
          </div>
          <small className="muted">{he.sharing.roleHints[inviteRole]}</small>
          {emailError && <small className="error">{emailError}</small>}
          <small className="muted">{he.sharing.allowlistHint}</small>
          <div className="form-actions">
            <button
              type="submit"
              className="button-primary"
              disabled={!normalized || Boolean(emailError)}
            >
              {busy ? he.sharing.inviting : he.sharing.invite}
            </button>
          </div>
        </fieldset>
      </form>
      {failed && (
        <p className="error" role="alert">
          {he.sharing.error}
        </p>
      )}
      {created && (
        <div className="invite-ready" role="status">
          <p>{he.sharing.linkReady(created)}</p>
          <LinkActions planner={planner} />
        </div>
      )}
      {pending.length > 0 && (
        <>
          <h4>{he.sharing.pendingTitle}</h4>
          <ul className="member-list">
            {pending.map((invite) => (
              <li key={invite.id}>
                <div className="member-main">
                  <strong dir="ltr">{invite.email}</strong>
                  <span className="muted small">
                    {he.sharing.pendingRole(he.planners.roles[invite.role])}
                  </span>
                </div>
                <div className="member-actions">
                  <button
                    type="button"
                    className="button-secondary small"
                    onClick={() =>
                      cancelInvite(planner.id, invite.email).catch((error: unknown) => {
                        console.error(error)
                        setFailed(true)
                      })
                    }
                  >
                    {he.sharing.cancelInvite}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {!created && <LinkActions planner={planner} />}
        </>
      )}
    </div>
  )
}

/** הקישור עצמו, עם העתקה ושליחה (תפריט השיתוף של המכשיר, למשל וואטסאפ). */
function LinkActions({ planner }: { planner: PlannerWithId }) {
  const link = joinLink(planner.id)
  const [copied, setCopied] = useState(false)
  const canShare = typeof navigator.share === 'function'

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch (error) {
      console.error(error)
    }
  }

  const share = () => {
    navigator
      .share({ text: he.sharing.shareText(planner.name), url: link })
      .catch((error: unknown) => console.error(error))
  }

  return (
    <div className="link-actions">
      <input
        type="text"
        readOnly
        dir="ltr"
        value={link}
        aria-label={he.sharing.linkLabel}
        onFocus={(e) => e.target.select()}
      />
      <div className="form-actions">
        <button type="button" className="button-secondary small" onClick={copy}>
          {copied ? he.sharing.copied : he.sharing.copy}
        </button>
        {canShare && (
          <button type="button" className="button-secondary small" onClick={share}>
            {he.sharing.share}
          </button>
        )}
      </div>
    </div>
  )
}
