import { describe, expect, it } from 'vitest'
import { authErrorCode, authErrorMessage } from './authErrors'
import { he } from '../i18n/he'

describe('authErrorMessage', () => {
  it('explains known errors', () => {
    expect(authErrorMessage('auth/unauthorized-domain')).toBe(
      he.signIn.errors['auth/unauthorized-domain'],
    )
  })

  it('falls back to a generic message', () => {
    expect(authErrorMessage('auth/something-new')).toBe(he.signIn.error)
    expect(authErrorMessage(undefined)).toBe(he.signIn.error)
  })
})

describe('authErrorCode', () => {
  it('reads the code of a Firebase error', () => {
    expect(authErrorCode({ code: 'auth/popup-blocked' })).toBe('auth/popup-blocked')
    expect(authErrorCode(new Error('x'))).toBeUndefined()
    expect(authErrorCode(null)).toBeUndefined()
  })
})
