export type Theme = 'dark' | 'light'

/** Clé de stockage. Le script de index.html lit la même clé avant le premier rendu. */
export const THEME_STORAGE_KEY = 'nodus:theme'

const DEFAULT_THEME: Theme = 'dark'

/** Couleur de la barre du navigateur mobile (même valeur que --color-canvas de chaque thème). */
const THEME_COLORS: Record<Theme, string> = {
  dark: '#171c27',
  light: '#f6f1e6',
}

function isTheme(value: unknown): value is Theme {
  return value === 'dark' || value === 'light'
}

/** Thème enregistré, ou sombre si rien (ou une valeur inconnue) n'est enregistré. */
export function readStoredTheme(): Theme {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    return isTheme(stored) ? stored : DEFAULT_THEME
  } catch {
    return DEFAULT_THEME
  }
}

/** Thème actuellement appliqué au document : source de vérité de l'interface. */
export function getCurrentTheme(): Theme {
  const applied = document.documentElement.dataset.theme
  return isTheme(applied) ? applied : DEFAULT_THEME
}

/** Applique le thème au document (sans l'enregistrer). */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme])
}

const listeners = new Set<() => void>()

function notify() {
  listeners.forEach((listener) => listener())
}

/** Applique et enregistre le thème. Si le stockage est indisponible, le choix vaut pour la session. */
export function setTheme(theme: Theme): void {
  applyTheme(theme)
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Stockage indisponible : le thème reste appliqué jusqu'à l'actualisation.
  }
  notify()
}

/** Abonnement pour useSyncExternalStore. Suit aussi un changement fait dans un autre onglet. */
export function subscribeToTheme(listener: () => void): () => void {
  listeners.add(listener)

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) return
    applyTheme(readStoredTheme())
    listener()
  }
  window.addEventListener('storage', handleStorage)

  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', handleStorage)
  }
}
