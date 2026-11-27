import type { CardType } from '../../types/models'
import { CARD_TYPE_META } from '../../utils/cardTypes'

interface CardTypeBadgeProps {
  type: CardType
  className?: string
}

export function CardTypeBadge({ type, className = '' }: CardTypeBadgeProps) {
  const { label, icon: Icon } = CARD_TYPE_META[type]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md bg-raised px-2 py-1 text-xs text-muted ${className}`}
    >
      <Icon size={12} aria-hidden="true" />
      {label}
    </span>
  )
}