import { ArrowLeft, ArrowRight } from 'lucide-react'
import type { RelationDirection } from '../../services/database'

interface DirectionChipProps {
  direction: RelationDirection
}

/** Sens de la relation, vu depuis la carte consultée. */
export function DirectionChip({ direction }: DirectionChipProps) {
  if (direction === 'outgoing') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-gold/40 px-2 py-1 text-xs text-gold">
        <ArrowRight size={12} aria-hidden="true" />
        Sortante
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-line px-2 py-1 text-xs text-muted">
      <ArrowLeft size={12} aria-hidden="true" />
      Entrante
    </span>
  )
}
