import type { BackupCounts } from '../../services/backup'
import { pluralize } from '../../utils/pluralize'

export const COUNT_STATS = [
  { key: 'workspaces', label: 'Espaces' },
  { key: 'cards', label: 'Cartes' },
  { key: 'relations', label: 'Relations' },
  { key: 'images', label: 'Images' },
] as const

/** « 2 espaces, 5 cartes, 3 relations et 4 images ». */
export function describeCounts(counts: BackupCounts): string {
  return (
    `${pluralize(counts.workspaces, 'espace')}, ${pluralize(counts.cards, 'carte')}, ` +
    `${pluralize(counts.relations, 'relation')} et ${pluralize(counts.images, 'image')}`
  )
}
