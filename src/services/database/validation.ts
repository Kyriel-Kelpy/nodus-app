import { ACCENT_COLORS, CARD_TYPES } from '../../types/models'
import type { AccentColor, CardType } from '../../types/models'
import { DataError } from './errors'

export const LIMITS = {
  name: 120,
  title: 200,
  description: 2000,
  label: 120,
} as const

export function cleanRequiredText(value: string, label: string, maxLength: number): string {
  const trimmed = value.trim()
  if (trimmed.length === 0) {
    throw new DataError('INVALID_INPUT', `${label} ne peut pas être vide.`)
  }
  if (trimmed.length > maxLength) {
    throw new DataError('INVALID_INPUT', `${label} dépasse ${maxLength} caractères.`)
  }
  return trimmed
}

export function cleanOptionalText(
  value: string | undefined,
  label: string,
  maxLength: number,
): string {
  if (value === undefined) return ''
  const trimmed = value.trim()
  if (trimmed.length > maxLength) {
    throw new DataError('INVALID_INPUT', `${label} dépasse ${maxLength} caractères.`)
  }
  return trimmed
}

export function parseAccentColor(value: string): AccentColor {
  const found = ACCENT_COLORS.find((color) => color === value)
  if (!found) {
    throw new DataError('INVALID_INPUT', `Couleur inconnue : « ${value} ».`)
  }
  return found
}

export function parseCardType(value: string): CardType {
  const found = CARD_TYPES.find((type) => type === value)
  if (!found) {
    throw new DataError('INVALID_INPUT', `Type de carte inconnu : « ${value} ».`)
  }
  return found
}