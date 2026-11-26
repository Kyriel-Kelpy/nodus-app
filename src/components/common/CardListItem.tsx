import { Link2 } from 'lucide-react'
import type { CardSummary } from '../../types'
import { formatRelativeTime } from '../../utils/formatRelativeTime'

interface CardListItemProps {
  card: CardSummary
  onOpen: (card: CardSummary) => void
}

export function CardListItem({ card, onOpen }: CardListItemProps) {
  return (
    <button
      type="button"
      onClick={() => onOpen(card)}
      className="flex w-full flex-col gap-1 px-5 py-4 text-left transition-colors hover:bg-raised"
    >
      <span className="flex items-baseline justify-between gap-4">
        <span className="truncate font-display text-base text-ink">{card.title}</span>
        <span className="shrink-0 text-xs text-faint">
          {formatRelativeTime(card.lastViewedAt)}
        </span>
      </span>
      <span className="line-clamp-1 text-sm text-muted">{card.excerpt}</span>
      <span className="mt-1 flex items-center gap-3 text-xs text-faint">
        <span className="truncate">{card.workspaceName}</span>
        <span className="flex shrink-0 items-center gap-1">
          <Link2 size={12} aria-hidden="true" />
          {card.connections}
        </span>
      </span>
    </button>
  )
}