import { useMemo } from 'react'
import type { CardViewMode } from '../../hooks/useCardViewMode'
import type { CardRecord } from '../../types/models'
import { getContentPreview } from '../../utils/richText'
import type { CardDisplayProps } from './cardDisplay'
import { CardRow } from './CardRow'
import { CardTile } from './CardTile'

interface CardCollectionProps {
  cards: CardRecord[]
  mode: CardViewMode
}

function byMostRecentlyModified(a: CardRecord, b: CardRecord): number {
  return (
    b.updatedAt.localeCompare(a.updatedAt) ||
    b.createdAt.localeCompare(a.createdAt) ||
    a.id.localeCompare(b.id)
  )
}

/** Liste plate des cartes (grille ou liste), de la plus récemment modifiée à la plus ancienne. */
export function CardCollection({ cards, mode }: CardCollectionProps) {
  const items = useMemo<CardDisplayProps[]>(() => {
    const titles = new Map(cards.map((card) => [card.id, card.title] as const))
    return [...cards].sort(byMostRecentlyModified).map((card) => {
      const parentTitle = card.parentId === null ? undefined : titles.get(card.parentId)
      return {
        card,
        preview: getContentPreview(card.content) || card.description,
        parentLabel:
          card.parentId === null
            ? null
            : parentTitle !== undefined
              ? `Dans « ${parentTitle} »`
              : 'Sous-carte',
      }
    })
  }, [cards])

  if (mode === 'list') {
    return (
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
        {items.map((item) => (
          <li key={item.card.id}>
            <CardRow {...item} />
          </li>
        ))}
      </ul>
    )
  }

  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => (
        <li key={item.card.id}>
          <CardTile {...item} />
        </li>
      ))}
    </ul>
  )
}