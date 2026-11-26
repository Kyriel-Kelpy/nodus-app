import { useId } from 'react'
import { ACCENT_COLORS } from '../../types/models'
import type { AccentColor } from '../../types/models'
import { ACCENT_COLOR_LABELS, ACCENT_SWATCH_CLASSES } from '../../utils/accentColors'

interface ColorPickerProps {
  value: AccentColor | null
  onChange: (color: AccentColor | null) => void
  legend?: string
  /** Ajoute l'option « Aucune » (cartes). Les espaces ont toujours une couleur. */
  allowNone?: boolean
  disabled?: boolean
}

interface Option {
  key: string
  value: AccentColor | null
  label: string
  swatchClass: string
}

/** Sélecteur de couleur : boutons radio natifs (navigation clavier par flèches incluse). */
export function ColorPicker({
  value,
  onChange,
  legend = 'Couleur',
  allowNone = false,
  disabled = false,
}: ColorPickerProps) {
  const name = useId()

  const options: Option[] = [
    ...(allowNone
      ? [{ key: 'none', value: null, label: 'Aucune', swatchClass: 'border border-dashed border-faint' }]
      : []),
    ...ACCENT_COLORS.map((color) => ({
      key: color,
      value: color,
      label: ACCENT_COLOR_LABELS[color],
      swatchClass: ACCENT_SWATCH_CLASSES[color],
    })),
  ]

  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="sr-only">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.key} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={option.key}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <span className="flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm text-muted transition-colors hover:border-gold/40 peer-checked:border-gold peer-checked:text-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold peer-disabled:opacity-50">
              <span aria-hidden="true" className={`size-3.5 rounded-full ${option.swatchClass}`} />
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}