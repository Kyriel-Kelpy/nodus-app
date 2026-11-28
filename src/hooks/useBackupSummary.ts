import { db } from '../services/database/db'
import { getCardImageIds } from '../services/database/imageService'
import type { BackupCounts } from '../services/backup'
import { useLiveData } from './useLiveData'

/**
 * Ce qu'une sauvegarde contiendrait en ce moment, lu dans la base (se met à jour en direct).
 * Les images comptées sont celles que l'export archive : référencées par une carte et présentes.
 */
async function readBackupCounts(): Promise<BackupCounts> {
  const referenced = new Set<string>()
  await db.cards.each((card) => {
    for (const imageId of getCardImageIds(card)) referenced.add(imageId)
  })
  const [workspaces, cards, relations, images] = await Promise.all([
    db.workspaces.count(),
    db.cards.count(),
    db.relations.count(),
    db.images.where('id').anyOf([...referenced]).count(),
  ])
  return { workspaces, cards, relations, images }
}

export function useBackupSummary() {
  return useLiveData<BackupCounts>(readBackupCounts, [])
}
