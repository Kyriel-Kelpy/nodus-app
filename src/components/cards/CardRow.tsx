import { CornerDownRight, Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ACCENT_SWATCH_CLASSES } from '../../utils/accentColors'
import { formatRelativeTime } from '../../utils/formatRelativeTime'
import { StoredImage } from '../common/StoredImage'
import { CardTypeBadge } from './CardTypeBadge'
import type { CardDisplayProps } from './cardDisplay'

/** Carte en vue liste. */
export function CardRow({ card, preview, parentLabel }: CardDisplayProps) {
  return (
    <Link
      to={`/cartes/${card.id}`}
      className="flex items-start gap-4 px-5 py-4 nodus-motion-row transition-colors hover:bg-raised"
    >
      <span
        aria-hidden="true"
        className={`mt-2 size-2.5 shrink-0 rounded-full ${card.color ? ACCENT_SWATCH_CLASSES[card.color] : 'bg-line'}`}
      />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="truncate font-display text-base text-ink">{card.title}</span>
          <CardTypeBadge type={card.type} />
          {card.isFavorite && (
            <span className="inline-flex" title="Favori">
              <Star size={14} className="fill-gold text-gold" aria-hidden="true" />
              <span className="sr-only">Favori</span>
            </span>
          )}
        </span>
        {preview && <span className="mt-1 line-clamp-1 block text-sm text-muted">{preview}</span>}
        <span className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-faint">
          {parentLabel && (
            <span className="flex min-w-0 items-center gap-1.5">
              <CornerDownRight size={12} className="shrink-0" aria-hidden="true" />
              <span className="truncate">{parentLabel}</span>
            </span>
          )}
          <span>Modifiée {formatRelativeTime(card.updatedAt)}</span>
        </span>
      </span>
      {card.cover && (
        <StoredImage
          imageId={card.cover}
          alt=""
          hideWhenMissing
          className="size-14 shrink-0 rounded-lg border border-line object-cover"
        />
      )}
    </Link>
  )
}