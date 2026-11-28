import type {
  CardRecord,
  CardRelationRecord,
  ImageRecord,
  WorkspaceRecord,
} from '../../types/models'

/**
 * Format d'archive de sauvegarde NODUS (ZIP).
 *
 *   nodus-backup-YYYY-MM-DD.zip
 *   ├── manifest.json   description de l'archive (voir BackupManifest)
 *   ├── data.json       toutes les données sauf les fichiers image (voir BackupData)
 *   └── images/
 *       └── <id>.<ext>  un fichier par image référencée, octets identiques à ceux stockés
 *
 * VERSIONNAGE. `formatVersion` est incrémenté à chaque changement incompatible (champ renommé,
 * supprimé ou de sens différent). Un ajout de champ optionnel ne change pas la version : un lecteur
 * ignore les champs qu'il ne connaît pas. Un lecteur refuse une archive dont la version est
 * supérieure à celle qu'il connaît et migre les versions plus anciennes.
 */
export const BACKUP_APP_NAME = 'NODUS'
export const BACKUP_FORMAT_VERSION = 1

export const BACKUP_FILES = {
  manifest: 'manifest.json',
  data: 'data.json',
  imagesDir: 'images/',
} as const

export type BackupWarningCode =
  | 'CARD_WORKSPACE_MISSING'
  | 'PARENT_CARD_MISSING'
  | 'RELATION_CARD_MISSING'
  | 'IMAGE_MISSING'
  | 'IMAGE_UNREADABLE'
  | 'TEMPORARY_URL_IN_CONTENT'

/** Donnée absente ou incohérente rencontrée à l'export. Les données sont exportées telles quelles. */
export interface BackupWarning {
  code: BackupWarningCode
  message: string
  cardId?: string
  relationId?: string
  imageId?: string
}

export interface BackupCounts {
  workspaces: number
  cards: number
  relations: number
  images: number
}

export interface BackupManifest {
  /** Toujours « NODUS ». */
  app: typeof BACKUP_APP_NAME
  formatVersion: number
  /** Version de l'application ayant créé l'archive, null si inconnue. */
  appVersion: string | null
  /** Date de création (ISO 8601, UTC). */
  createdAt: string
  counts: BackupCounts
  /** Fichiers de l'archive, par rôle. */
  files: { data: string; imagesDir: string }
  warnings: BackupWarning[]
}

/**
 * Image de l'archive : les métadonnées de la table `images` sans le Blob, plus le chemin du fichier.
 * `id` est l'identifiant déjà utilisé par `CardRecord.cover` et par les nœuds `image` des contenus.
 */
export type BackupImageEntry = Omit<ImageRecord, 'blob'> & {
  /** Chemin dans l'archive, par exemple « images/<id>.webp ». */
  file: string
}

/**
 * Contenu de data.json. Les enregistrements sont ceux de la base, tels quels : identifiants,
 * hiérarchie (`parentId`), favoris, dates, relations orientées (`sourceCardId` → `targetCardId`)
 * et contenus TipTap complets.
 */
export interface BackupData {
  workspaces: WorkspaceRecord[]
  cards: CardRecord[]
  relations: CardRelationRecord[]
  images: BackupImageEntry[]
}

export type BackupErrorCode =
  | 'DATABASE_UNAVAILABLE'
  | 'INVALID_DATA'
  | 'INCOMPLETE_DATA'
  | 'ARCHIVE_TOO_LARGE'
  | 'ARCHIVE_FAILED'

export class BackupError extends Error {
  readonly code: BackupErrorCode
  readonly warnings: BackupWarning[]

  constructor(code: BackupErrorCode, message: string, warnings: BackupWarning[] = []) {
    super(message)
    this.name = 'BackupError'
    this.code = code
    this.warnings = warnings
  }
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** « nodus-backup-2026-11-29.zip » (date locale de l'utilisateur). */
export function backupFileName(date: Date): string {
  return `nodus-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.zip`
}
