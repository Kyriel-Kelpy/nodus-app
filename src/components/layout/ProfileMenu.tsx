import { Moon, Settings, Sun, User } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDismissable } from '../../hooks/useDismissable'
import { useShell } from '../../hooks/useShell'
import { useTheme } from '../../hooks/useTheme'

export function ProfileMenu() {
  const { demoEnabled, setDemoEnabled } = useShell()
  const { theme, toggleTheme } = useTheme()
  const isLight = theme === 'light'
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const containerRef = useDismissable<HTMLDivElement>(open, close)

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="Profil et préférences"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="grid size-9 place-items-center rounded-full border border-line bg-raised text-muted transition-colors hover:border-gold/50 hover:text-ink"
      >
        <User size={16} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 mt-2 w-72 rounded-xl border border-line bg-raised p-1.5 shadow-xl shadow-black/30"
        >
          <div className="px-3 py-3">
            <p className="font-display text-base text-ink">Espace personnel</p>
            <p className="mt-1 text-xs leading-relaxed text-faint">
              NODUS fonctionne sans compte pour le moment.
            </p>
          </div>
          <div className="my-1 border-t border-line" />

          <Link
            to="/parametres"
            role="menuitem"
            onClick={close}
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted transition-colors hover:bg-overlay hover:text-ink"
          >
            <Settings size={16} aria-hidden="true" />
            Préférences
          </Link>

          <button
            type="button"
            role="menuitem"
            onClick={toggleTheme}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-muted transition-colors hover:bg-overlay hover:text-ink"
          >
            {isLight ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}
            {isLight ? 'Passer au mode sombre' : 'Passer au mode clair'}
          </button>

          {import.meta.env.DEV && (
            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={demoEnabled}
              onClick={() => setDemoEnabled(!demoEnabled)}
              className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-muted transition-colors hover:bg-overlay hover:text-ink"
            >
              <span>Données de démonstration</span>
              <span
                aria-hidden="true"
                className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
                  demoEnabled ? 'bg-gold' : 'bg-line'
                }`}
              >
                <span
                  className={`absolute top-0.5 size-4 rounded-full bg-knob shadow-sm shadow-black/40 transition-all ${
                    demoEnabled ? 'left-[1.125rem]' : 'left-0.5'
                  }`}
                />
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}