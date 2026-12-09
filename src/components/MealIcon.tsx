import type { MealType } from '../data/types'

/**
 * אייקון קווי לכל ארוחה, כמו בעיצוב של פסטל (v2.1.0): שמש לבוקר, קערה לצהריים, ירח לערב,
 * ולארוחות הביניים תפוח וכוס.
 */
export function MealIcon({ mealType }: { mealType: MealType }) {
  return (
    <svg
      className="meal-svg"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[mealType]}
    </svg>
  )
}

const PATHS: Record<MealType, React.ReactNode> = {
  breakfast: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  morningSnack: (
    <>
      <path d="M12 7c-3-3-8-1-8 4 0 5 4 10 8 10s8-5 8-10c0-5-5-7-8-4z" />
      <path d="M12 7c0-2 1-4 3-5" />
    </>
  ),
  lunch: (
    <>
      <path d="M3 11h18a9 9 0 0 1-18 0z" />
      <path d="M8 7c0-1.5 1-2 1-3M12 7c0-1.5 1-2 1-3M16 7c0-1.5 1-2 1-3" />
    </>
  ),
  afternoonSnack: (
    <>
      <path d="M5 8h12v5a6 6 0 0 1-12 0z" />
      <path d="M17 9h1.5a2.5 2.5 0 0 1 0 5H17" />
      <path d="M9 2.5c0 1.5-1 2-1 3.5M13 2.5c0 1.5-1 2-1 3.5" />
    </>
  ),
  dinner: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />,
}
