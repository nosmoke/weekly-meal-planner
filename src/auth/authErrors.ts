import { he } from '../i18n/he'

/** מתרגם קוד שגיאה של Firebase Auth להודעה בעברית. הקוד עצמו מוצג גם הוא, לאבחון. */
export function authErrorMessage(code: string | undefined): string {
  const messages: Record<string, string> = he.signIn.errors
  return (code && messages[code]) || he.signIn.error
}

export function authErrorCode(error: unknown): string | undefined {
  const code = (error as { code?: unknown } | null)?.code
  return typeof code === 'string' ? code : undefined
}
