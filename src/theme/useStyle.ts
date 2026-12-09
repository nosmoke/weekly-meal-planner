import { useEffect, useState } from 'react'
import {
  applyStyle,
  loadStylePreference,
  saveStylePreference,
  type StylePreference,
} from './styles'

export function useStyle() {
  const [preference, setPreference] = useState<StylePreference>(loadStylePreference)

  useEffect(() => applyStyle(preference), [preference])

  const choose = (pref: StylePreference) => {
    saveStylePreference(pref)
    setPreference(pref)
  }

  return { preference, setPreference: choose }
}
