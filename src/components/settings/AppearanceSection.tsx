import { Moon, Sun } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useTheme } from '../../hooks/useTheme'
import type { Theme } from '../../utils/theme'

const OPTIONS: { value: Theme; label: string; hint: string; icon: LucideIcon }[] = [
  { value: 'dark', label: 'Sombre', hint: 'Fond ardoise, accents dorés.', icon: Moon },
  { value: 'light', label: 'Clair', hint: 'Fond parchemin, texte encre.', icon: Sun },
]

/** Choix du thème. Il est enregistré dans ce navigateur et retrouvé à chaque visite. */
export function AppearanceSection() {
  const { theme, setTheme } = useTheme()

  return (
    <section
      aria-labelledby="appearance-title"
      className="rounded-xl border border-line bg-surface p-5 sm:p-6"
    >
      <h2 id="appearance-title" className="font-display text-xl text-ink">
        Apparence
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
        Choisissez l’ambiance de NODUS. Votre choix est conservé dans ce navigateur.
      </p>

      <fieldset className="mt-5">
        <legend className="sr-only">Thème de l’interface</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {OPTIONS.map(({ value, label, hint, icon: Icon }) => (
            <label key={value} className="cursor-pointer">
              <input
                type="radio"
                name="theme"
                value={value}
                checked={theme === value}
                onChange={() => setTheme(value)}
                className="peer sr-only"
              />
              <span className="flex items-start gap-3 rounded-lg border border-line bg-raised/50 px-4 py-3 transition-colors hover:border-gold/50 peer-checked:border-gold peer-checked:bg-raised peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold">
                <Icon size={18} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
                <span>
                  <span className="block text-sm font-medium text-ink">{label}</span>
                  <span className="mt-0.5 block text-xs text-muted">{hint}</span>
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </section>
  )
}
