import { useEffect, useState } from 'react'
import { RECOMMENDED_BACKGROUND, type StylePreference } from './styles'
import {
  applyBackground,
  resolveBackground,
  loadBackgroundPreference,
  saveBackgroundPreference,
  type BackgroundPreference,
} from './backgrounds'

export function useBackground(style: StylePreference) {
  const [preference, setPreference] = useState<BackgroundPreference>(loadBackgroundPreference)

  useEffect(
    () => applyBackground(resolveBackground(preference, RECOMMENDED_BACKGROUND[style])),
    [preference, style],
  )

  const choose = (pref: BackgroundPreference) => {
    saveBackgroundPreference(pref)
    setPreference(pref)
  }

  return { preference, setPreference: choose }
}
