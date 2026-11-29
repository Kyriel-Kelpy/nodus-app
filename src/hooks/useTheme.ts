import { useCallback, useSyncExternalStore } from 'react'
import { getCurrentTheme, setTheme, subscribeToTheme } from '../utils/theme'
import type { Theme } from '../utils/theme'

/** Thème courant (clair ou sombre) et ses actions. Partagé entre tous les composants qui l'utilisent. */
export function useTheme() {
  const theme = useSyncExternalStore<Theme>(subscribeToTheme, getCurrentTheme, () => 'dark')

  const toggleTheme = useCallback(() => {
    setTheme(getCurrentTheme() === 'light' ? 'dark' : 'light')
  }, [])

  return { theme, setTheme, toggleTheme }
}
