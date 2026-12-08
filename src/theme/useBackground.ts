import { useEffect, useState } from 'react'
import {
  applyBackground,
  loadBackgroundPreference,
  saveBackgroundPreference,
  type BackgroundPreference,
} from './backgrounds'

export function useBackground() {
  const [preference, setPreference] = useState<BackgroundPreference>(loadBackgroundPreference)

  useEffect(() => applyBackground(preference), [preference])

  const choose = (pref: BackgroundPreference) => {
    saveBackgroundPreference(pref)
    setPreference(pref)
  }

  return { preference, setPreference: choose }
}
