import type { Table } from 'dexie'
import { db } from '../database/db'
import { invalidateImageUrlCache } from '../database/imageUrlCache'
import type { BackupCounts } from './backupFormat'
import { readBackupArchive } from './backupReader'
import { RestoreError } from './restoreFormat'
import type { PreparedRestore, RestoreOptions, RestoreReport } from './restoreFormat'

/** Taille des lots d'écriture. Les images pèsent plus lourd : lots plus petits. */
const WRITE_BATCH = 500
const IMAGE_WRITE_BATCH = 25

let restoreRunning = false

async function addInBatches<T>(table: Table<T, string>, records: T[], batchSize: number): Promise<void> {
  for (let start = 0; start < records.length; start += batchSize) {
    await table.bulkAdd(records.slice(start, start + batchSize))
  }
}

function sameCounts(a: BackupCounts, b: BackupCounts): boolean {
  return (
    a.workspaces === b.workspaces && a.cards === b.cards && a.relations === b.relations && a.images === b.images
  )
}

function isQuotaError(error: unknown): boolean {
  for (let current: unknown = error, depth = 0; current instanceof Error && depth < 5; depth += 1) {
    if (current.name === 'QuotaExceededError') return true
    current = (current as { inner?: unknown }).inner
  }
  return false
}

/** Erreur de la transaction → erreur de restauration lisible. La base précédente est intacte dans tous les cas. */
function toRestoreError(error: unknown): RestoreError {
  if (error instanceof RestoreError) return error
  if (isQuotaError(error)) {
    return new RestoreError(
      'STORAGE_FULL',
      'L’espace de stockage de cet appareil est insuffisant pour restaurer cette sauvegarde. Vos données actuelles n’ont pas été modifiées.',
    )
  }
  const detail = error instanceof Error && error.message ? ` (${error.message})` : ''
  return new RestoreError(
    'RESTORE_FAILED',
    `La restauration a échoué${detail}. Vos données actuelles n’ont pas été modifiées.`,
  )
}

/**
 * Lit et valide une archive, sans toucher à la base de données. À appeler avant de demander une
 * confirmation : l'archive est déjà entièrement contrôlée quand l'utilisateur confirme.
 */
export async function prepareRestore(file: Blob, options: RestoreOptions = {}): Promise<PreparedRestore> {
  const { mode = 'replace' } = options
  const { manifest, payload, warnings, archiveWarnings } = await readBackupArchive(file, options)
  return {
    mode,
    manifest,
    counts: {
      workspaces: payload.workspaces.length,
      cards: payload.cards.length,
      relations: payload.relations.length,
      images: payload.images.length,
    },
    warnings,
    archiveWarnings,
    payload,
  }
}

/**
 * Remplace TOUTES les données locales par celles d'une archive déjà validée (`prepareRestore`).
 *
 * Tout se passe dans une seule transaction Dexie : les quatre tables sont vidées puis remplies, et la
 * transaction n'est validée que si le nombre d'enregistrements écrits correspond à l'archive. À la
 * moindre erreur (écriture refusée, stockage plein, base fermée…), elle est annulée : la base
 * précédente reste exactement telle qu'elle était. Rien n'est lu ni calculé de façon asynchrone
 * pendant la transaction (une transaction IndexedDB se validerait toute seule) : les Blob sont prêts.
 */
export async function applyRestore(
  prepared: PreparedRestore,
  options: Pick<RestoreOptions, 'onProgress'> = {},
): Promise<RestoreReport> {
  if (restoreRunning) {
    throw new RestoreError('RESTORE_IN_PROGRESS', 'Une restauration est déjà en cours.')
  }
  restoreRunning = true

  const { workspaces, cards, relations, images } = prepared.payload
  try {
    options.onProgress?.({ step: 'database', done: 0, total: 1 })
    const replaced = await db.transaction('rw', db.workspaces, db.cards, db.relations, db.images, async () => {
      const previous: BackupCounts = {
        workspaces: await db.workspaces.count(),
        cards: await db.cards.count(),
        relations: await db.relations.count(),
        images: await db.images.count(),
      }

      await db.workspaces.clear()
      await db.cards.clear()
      await db.relations.clear()
      await db.images.clear()

      await addInBatches(db.workspaces, workspaces, WRITE_BATCH)
      await addInBatches(db.cards, cards, WRITE_BATCH)
      await addInBatches(db.relations, relations, WRITE_BATCH)
      await addInBatches(db.images, images, IMAGE_WRITE_BATCH)

      // Dernier garde-fou, dans la transaction : si les comptes ne correspondent pas, tout est annulé.
      const written: BackupCounts = {
        workspaces: await db.workspaces.count(),
        cards: await db.cards.count(),
        relations: await db.relations.count(),
        images: await db.images.count(),
      }
      if (!sameCounts(written, prepared.counts)) {
        throw new RestoreError('RESTORE_FAILED', 'Les données écrites ne correspondent pas à l’archive.')
      }
      return previous
    })
    // Les mêmes identifiants peuvent contenir des blobs différents après remplacement.
    // Rafraîchit les URLs blob des images actuellement affichées, une fois la transaction validée.
    invalidateImageUrlCache()
    options.onProgress?.({ step: 'database', done: 1, total: 1 })

    return {
      mode: prepared.mode,
      manifest: prepared.manifest,
      restored: prepared.counts,
      replaced,
      warnings: prepared.warnings,
      archiveWarnings: prepared.archiveWarnings,
    }
  } catch (error) {
    throw toRestoreError(error)
  } finally {
    restoreRunning = false
  }
}

/** Lit, valide puis restaure une archive en une seule opération (mode remplacement). */
export async function restoreBackup(file: Blob, options: RestoreOptions = {}): Promise<RestoreReport> {
  const prepared = await prepareRestore(file, options)
  return applyRestore(prepared, options)
}
