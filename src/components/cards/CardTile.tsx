import { CornerDownRight, Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ACCENT_SWATCH_CLASSES } from '../../utils/accentColors'
import { formatRelativeTime } from '../../utils/formatRelativeTime'
import { StoredImage } from '../common/StoredImage'
import { CardTypeBadge } from './CardTypeBadge'
import type { CardDisplayProps } from './cardDisplay'

/** Carte en vue grille. */
export function CardTile({ card, preview, parentLabel }: CardDisplayProps) {
  return (
    <Link
      to={`/cartes/${card.id}`}
      className="relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface p-5 nodus-motion-card transition-colors hover:border-gold/50 hover:bg-raised"
    >
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-1 ${card.color ? ACCENT_SWATCH_CLASSES[card.color] : 'bg-line'}`}
      />
      {card.cover && (
        <StoredImage
          imageId={card.cover}
          alt=""
          hideWhenMissing
          className="-mx-5 -mt-5 mb-4 block aspect-video w-[calc(100%+2.5rem)] max-w-none object-cover"
        />
      )}
      <span className="flex items-center justify-between gap-3">
        <CardTypeBadge type={card.type} />
        {card.isFavorite && (
          <span className="inline-flex" title="Favori">
            <Star size={16} className="fill-gold text-gold" aria-hidden="true" />
            <span className="sr-only">Favori</span>
          </span>
        )}
      </span>
      <span className="mt-4 line-clamp-2 break-words font-display text-lg text-ink">{card.title}</span>
      {preview && (
        <span className="mt-2 line-clamp-3 break-words text-sm leading-relaxed text-muted">{preview}</span>
      )}
      <span className="mt-auto flex flex-col gap-1 pt-5 text-xs text-faint">
        {parentLabel && (
          <span className="flex items-center gap-1.5">
            <CornerDownRight size={12} className="shrink-0" aria-hidden="true" />
            <span className="truncate">{parentLabel}</span>
          </span>
        )}
        <span>Modifiée {formatRelativeTime(card.updatedAt)}</span>
      </span>
    </Link>
  )
}