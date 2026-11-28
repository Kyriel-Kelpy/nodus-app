import type { CardRecord, ImageRecord } from '../../types/models'
import { db } from '../database/db'
import { getCardImageIds } from '../database/imageService'
import {
  BACKUP_APP_NAME,
  BACKUP_FILES,
  BACKUP_FORMAT_VERSION,
  BackupError,
  backupFileName,
} from './backupFormat'
import type { BackupData, BackupImageEntry, BackupManifest, BackupWarning } from './backupFormat'
import { ZipWriter, prepareZipEntry } from './zipWriter'
import type { PreparedZipEntry } from './zipWriter'

const IMAGE_EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

/** Identifiant utilisable tel quel comme nom de fichier (jamais de séparateur ni de « .. »). */
const SAFE_FILE_ID = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/

export interface BackupProgress {
  step: 'database' | 'images' | 'archive'
  done: number
  total: number
}

export interface CreateBackupOptions {
  /** Si vrai, toute donnée manquante ou incohérente fait échouer l'export au lieu d'être signalée. */
  strict?: boolean
  /** Date de création (par défaut : maintenant). Sert au manifeste et au nom du fichier. */
  now?: Date
  /** Version de l'application (par défaut : celle de package.json, injectée au build). */
  appVersion?: string | null
  onProgress?: (progress: BackupProgress) => void
}

export interface BackupResult {
  /** Archive ZIP prête à être téléchargée. */
  blob: Blob
  /** Nom de fichier conseillé : nodus-backup-YYYY-MM-DD.zip. */
  fileName: string
  manifest: BackupManifest
  /** Données manquantes ou incohérentes rencontrées (exportées telles quelles). Vide si tout va bien. */
  warnings: BackupWarning[]
}

function defaultAppVersion(): string | null {
  return typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : null
}

function byCreation<T extends { createdAt: string; id: string }>(a: T, b: T): number {
  return a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)
}

/** Vrai si une chaîne du contenu est une URL `blob:` : donnée temporaire qui ne doit jamais être persistée. */
function containsTemporaryUrl(value: unknown): boolean {
  if (typeof value === 'string') return value.startsWith('blob:')
  if (Array.isArray(value)) return value.some(containsTemporaryUrl)
  if (typeof value === 'object' && value !== null) {
    return Object.values(value).some(containsTemporaryUrl)
  }
  return false
}

interface Snapshot {
  workspaces: BackupData['workspaces']
  cards: CardRecord[]
  relations: BackupData['relations']
  images: ImageRecord[]
}

/** Lecture des quatre tables dans une seule transaction : un instantané cohérent. */
async function readSnapshot(): Promise<Snapshot> {
  try {
    return await db.transaction('r', db.workspaces, db.cards, db.relations, db.images, async () => ({
      workspaces: await db.workspaces.toArray(),
      cards: await db.cards.toArray(),
      relations: await db.relations.toArray(),
      images: await db.images.toArray(),
    }))
  } catch (error) {
    const detail = error instanceof Error ? ` (${error.message})` : ''
    throw new BackupError(
      'DATABASE_UNAVAILABLE',
      `Impossible de lire la base de données locale${detail}.`,
    )
  }
}

/** Contrôle des références du jeu de données (espaces, hiérarchie, relations, contenus). */
function checkReferences(snapshot: Snapshot): BackupWarning[] {
  const warnings: BackupWarning[] = []
  const workspaceIds = new Set(snapshot.workspaces.map((workspace) => workspace.id))
  const cardIds = new Set(snapshot.cards.map((card) => card.id))

  for (const card of snapshot.cards) {
    if (!workspaceIds.has(card.workspaceId)) {
      warnings.push({
        code: 'CARD_WORKSPACE_MISSING',
        message: `L’espace de la carte « ${card.title} » est introuvable.`,
        cardId: card.id,
      })
    }
    if (card.parentId !== null && !cardIds.has(card.parentId)) {
      warnings.push({
        code: 'PARENT_CARD_MISSING',
        message: `La carte parente de « ${card.title} » est introuvable.`,
        cardId: card.id,
      })
    }
    if (containsTemporaryUrl(card.content)) {
      warnings.push({
        code: 'TEMPORARY_URL_IN_CONTENT',
        message: `Le contenu de la carte « ${card.title} » contient une URL temporaire (blob:).`,
        cardId: card.id,
      })
    }
  }

  for (const relation of snapshot.relations) {
    for (const [role, cardId] of [
      ['source', relation.sourceCardId],
      ['cible', relation.targetCardId],
    ] as const) {
      if (!cardIds.has(cardId)) {
        warnings.push({
          code: 'RELATION_CARD_MISSING',
          message: `La carte ${role} d’une relation est introuvable.`,
          relationId: relation.id,
          cardId,
        })
      }
    }
  }

  return warnings
}

/**
 * Exporte l'intégralité des données NODUS dans une archive ZIP (format : voir backupFormat.ts).
 *
 * - Lecture seule : rien n'est modifié dans la base.
 * - Seules les images référencées (couverture ou contenu) sont archivées : les imports abandonnés,
 *   non encore nettoyés, sont des données temporaires et restent à l'écart.
 * - Une donnée manquante n'interrompt pas l'export (sauf `strict`) : elle est signalée dans
 *   `warnings` et dans le manifeste, et les références sont conservées telles quelles.
 */
export async function createBackup(options: CreateBackupOptions = {}): Promise<BackupResult> {
  const { strict = false, now = new Date(), onProgress } = options
  const appVersion = options.appVersion === undefined ? defaultAppVersion() : options.appVersion

  onProgress?.({ step: 'database', done: 0, total: 1 })
  const snapshot = await readSnapshot()
  onProgress?.({ step: 'database', done: 1, total: 1 })

  const warnings = checkReferences(snapshot)

  // Images référencées, et cartes qui les utilisent (pour signaler les images absentes).
  const imagesById = new Map(snapshot.images.map((image) => [image.id, image]))
  const referencedIds = new Set<string>()
  for (const card of snapshot.cards) {
    for (const imageId of getCardImageIds(card)) {
      referencedIds.add(imageId)
      if (!imagesById.has(imageId)) {
        warnings.push({
          code: 'IMAGE_MISSING',
          message: `Une image de la carte « ${card.title} » est introuvable.`,
          cardId: card.id,
          imageId,
        })
      }
    }
  }

  const toArchive = [...referencedIds]
    .filter((imageId) => imagesById.has(imageId))
    .sort()
    .map((imageId) => imagesById.get(imageId)!)

  const imageEntries: BackupImageEntry[] = []
  const imageFiles: PreparedZipEntry[] = []
  for (const [index, record] of toArchive.entries()) {
    onProgress?.({ step: 'images', done: index, total: toArchive.length })
    if (!SAFE_FILE_ID.test(record.id)) {
      throw new BackupError('INVALID_DATA', `Identifiant d’image inattendu : « ${record.id} ».`)
    }
    const file = `${BACKUP_FILES.imagesDir}${record.id}.${IMAGE_EXTENSIONS[record.mimeType] ?? 'bin'}`
    try {
      if (!(record.blob instanceof Blob)) throw new Error('données absentes')
      const prepared = await prepareZipEntry(file, record.blob)
      imageFiles.push(prepared)
      imageEntries.push({
        id: record.id,
        file,
        mimeType: record.mimeType,
        size: prepared.size,
        width: record.width,
        height: record.height,
        hash: record.hash,
        createdAt: record.createdAt,
      })
    } catch {
      warnings.push({
        code: 'IMAGE_UNREADABLE',
        message: 'Un fichier image n’a pas pu être lu dans la base : il est absent de l’archive.',
        imageId: record.id,
      })
    }
  }
  onProgress?.({ step: 'images', done: toArchive.length, total: toArchive.length })

  if (strict && warnings.length > 0) {
    throw new BackupError(
      'INCOMPLETE_DATA',
      warnings.length === 1
        ? `Export interrompu : ${warnings[0]!.message}`
        : `Export interrompu : ${warnings.length} problèmes de données (${warnings[0]!.message}).`,
      warnings,
    )
  }

  const data: BackupData = {
    workspaces: [...snapshot.workspaces].sort(byCreation),
    cards: [...snapshot.cards].sort(byCreation),
    relations: [...snapshot.relations].sort(byCreation),
    images: imageEntries,
  }
  const manifest: BackupManifest = {
    app: BACKUP_APP_NAME,
    formatVersion: BACKUP_FORMAT_VERSION,
    appVersion,
    createdAt: now.toISOString(),
    counts: {
      workspaces: data.workspaces.length,
      cards: data.cards.length,
      relations: data.relations.length,
      images: data.images.length,
    },
    files: { data: BACKUP_FILES.data, imagesDir: BACKUP_FILES.imagesDir },
    warnings,
  }

  onProgress?.({ step: 'archive', done: 0, total: 1 })
  try {
    const encoder = new TextEncoder()
    const zip = new ZipWriter(now)
    zip.add(
      await prepareZipEntry(
        BACKUP_FILES.manifest,
        encoder.encode(JSON.stringify(manifest, null, 2)),
        { compress: true },
      ),
    )
    zip.add(
      await prepareZipEntry(BACKUP_FILES.data, encoder.encode(JSON.stringify(data, null, 2)), {
        compress: true,
      }),
    )
    for (const imageFile of imageFiles) zip.add(imageFile)
    const blob = zip.finish()
    onProgress?.({ step: 'archive', done: 1, total: 1 })
    return { blob, fileName: backupFileName(now), manifest, warnings }
  } catch (error) {
    if (error instanceof BackupError) throw error
    const detail = error instanceof Error ? ` (${error.message})` : ''
    throw new BackupError('ARCHIVE_FAILED', `La création de l’archive a échoué${detail}.`)
  }
}
