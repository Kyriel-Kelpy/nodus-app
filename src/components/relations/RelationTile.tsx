import { Layers, Pencil, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { RelatedCard } from '../../services/database'
import { ACCENT_SWATCH_CLASSES } from '../../utils/accentColors'
import { CardTypeBadge } from '../cards/CardTypeBadge'
import { StoredImage } from '../common/StoredImage'
import { DirectionChip } from './DirectionChip'

interface RelationTileProps {
  item: RelatedCard
  /** Titre de la carte consultée, pour décrire le sens de la relation. */
  currentTitle: string
  workspaceName?: string
  onEdit: () => void
  onRemove: () => void
}

const ACTION_CLASSES =
  'inline-flex h-10 flex-1 items-center justify-center gap-2 text-sm text-muted transition-colors hover:bg-raised hover:text-ink'

/** Vignette d'une carte liée : ouvre la carte ; modification du libellé et suppression sous la vignette. */
export function RelationTile({ item, currentTitle, workspaceName, onEdit, onRemove }: RelationTileProps) {
  const { relation, card, direction } = item
  const sentence =
    direction === 'outgoing'
      ? `Relation sortante : « ${currentTitle} » vers « ${card.title} »`
      : `Relation entrante : « ${card.title} » vers « ${currentTitle} »`

  return (
    <li className="relative flex flex-col overflow-hidden rounded-xl border border-line bg-surface">
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 z-10 h-1 ${card.color ? ACCENT_SWATCH_CLASSES[card.color] : 'bg-line'}`}
      />
      <Link
        to={`/cartes/${card.id}`}
        title={sentence}
        className="flex flex-1 flex-col p-4 transition-colors hover:bg-raised"
      >
        {card.cover && (
          <StoredImage
            imageId={card.cover}
            alt=""
            hideWhenMissing
            className="-mx-4 -mt-4 mb-3 block aspect-video w-[calc(100%+2rem)] max-w-none object-cover"
          />
        )}
        <span className="flex flex-wrap items-center gap-2">
          <DirectionChip direction={direction} />
          <CardTypeBadge type={card.type} />
        </span>
        <span className="sr-only">{sentence}</span>
        <span className="mt-3 line-clamp-2 break-words font-display text-lg text-ink">{card.title}</span>
        {relation.label ? (
          <span className="mt-1.5 break-words text-sm font-medium text-gold">{relation.label}</span>
        ) : (
          <span className="mt-1.5 text-sm italic text-faint">Sans libellé</span>
        )}
        {workspaceName && (
          <span className="mt-auto flex items-center gap-1.5 pt-4 text-xs text-faint">
            <Layers size={12} className="shrink-0" aria-hidden="true" />
            <span className="truncate">{workspaceName}</span>
          </span>
        )}
      </Link>
      <div className="flex divide-x divide-line border-t border-line">
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Modifier le libellé de la relation avec « ${card.title} »`}
          className={ACTION_CLASSES}
        >
          <Pencil size={14} aria-hidden="true" />
          Libellé
        </button>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Retirer la relation avec « ${card.title} »`}
          className={`${ACTION_CLASSES} hover:text-tone-rose`}
        >
          <Trash2 size={14} aria-hidden="true" />
          Retirer
        </button>
      </div>
    </li>
  )
}
