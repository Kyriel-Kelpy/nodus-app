import type { AccentColor } from '../types/models'

export const ACCENT_COLOR_LABELS: Record<AccentColor, string> = {
  gold: 'Doré',
  sage: 'Sauge',
  sky: 'Ciel',
  rose: 'Rose',
}

/** Pastille pleine : sélecteur de couleur, liseré des cartes. */
export const ACCENT_SWATCH_CLASSES: Record<AccentColor, string> = {
  gold: 'bg-gold',
  sage: 'bg-tone-sage',
  sky: 'bg-tone-sky',
  rose: 'bg-tone-rose',
}