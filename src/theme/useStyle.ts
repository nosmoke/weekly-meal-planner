import { useEffect, useState } from 'react'
import {
  applyLayout,
  applyStyle,
  effectiveLayout,
  loadLayoutPreference,
  loadStylePreference,
  saveLayoutPreference,
  saveStylePreference,
  type LayoutPreference,
  type StylePreference,
} from './styles'

export function useStyle() {
  const [preference, setPreference] = useState<StylePreference>(loadStylePreference)
  const [layoutPreference, setLayoutPreference] = useState<LayoutPreference>(loadLayoutPreference)
  const layout = effectiveLayout(preference, layoutPreference)

  useEffect(() => applyStyle(preference), [preference])
  useEffect(() => applyLayout(layout), [layout])

  const choose = (pref: StylePreference) => {
    saveStylePreference(pref)
    setPreference(pref)
  }
  const chooseLayout = (pref: LayoutPreference) => {
    saveLayoutPreference(pref)
    setLayoutPreference(pref)
  }

  return {
    preference,
    setPreference: choose,
    layoutPreference,
    setLayoutPreference: chooseLayout,
    /** הפריסה שמוצגת בפועל */
    layout,
  }
}
