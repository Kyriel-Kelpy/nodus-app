import { LayoutGrid, List } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { CardViewMode } from '../../hooks/useCardViewMode'

interface ViewToggleProps {
  value: CardViewMode
  onChange: (mode: CardViewMode) => void
}

const OPTIONS: ReadonlyArray<{ mode: CardViewMode; label: string; icon: LucideIcon }> = [
  { mode: 'grid', label: 'Vue en grille', icon: LayoutGrid },
  { mode: 'list', label: 'Vue en liste', icon: List },
]

export function ViewToggle({ value, onChange }: ViewToggleProps) {
  return (
    <div
      role="group"
      aria-label="Mode d’affichage"
      className="inline-flex rounded-lg border border-line bg-surface p-0.5"
    >
      {OPTIONS.map(({ mode, label, icon: Icon }) => (
        <button
          key={mode}
          type="button"
          aria-pressed={value === mode}
          aria-label={label}
          title={label}
          onClick={() => onChange(mode)}
          className={`grid size-8 place-items-center rounded-md transition-colors ${
            value === mode ? 'bg-raised text-gold' : 'text-muted hover:text-ink'
          }`}
        >
          <Icon size={16} aria-hidden="true" />
        </button>
      ))}
    </div>
  )
}