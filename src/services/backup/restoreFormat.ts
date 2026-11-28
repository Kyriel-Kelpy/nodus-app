import type { CardRecord, CardRelationRecord, ImageRecord, WorkspaceRecord } from '../../types/models'
import { IMAGE_LIMITS } from '../database/imageService'
import type { BackupCounts, BackupManifest, BackupWarning } from './backupFormat'

/*
 * Restauration d'une archive de sauvegarde NODUS (voir backupFormat.ts pour le format).
 *
 * Principe : l'archive est lue, contrôlée et préparée EN MÉMOIRE (aucun accès en écriture à la base),
 * puis écrite dans UNE transaction Dexie qui vide les quatre tables et les remplit. Une archive
 * invalide est refusée avant toute écriture ; un échec pendant l'écriture annule la transaction.
 */

export type RestoreErrorCode =
  /** Fichier vide. */
  | 'EMPTY_FILE'
  /** Ce n'est pas une archive ZIP. */
  | 'NOT_A_ZIP'
  /** ZIP tronqué, endommagé ou incohérent (somme de contrôle, tailles, en-têtes). */
  | 'CORRUPT_ARCHIVE'
  /** ZIP valide mais utilisant une fonction non gérée (chiffrement, ZIP64, méthode de compression). */
  | 'UNSUPPORTED_ARCHIVE'
  /** Chemins dangereux, trop de fichiers ou fichiers démesurés. */
  | 'UNSAFE_ARCHIVE'
  /** ZIP lisible, mais pas une sauvegarde NODUS. */
  | 'NOT_A_NODUS_BACKUP'
  /** Archive créée par une version plus récente du format. */
  | 'UNSUPPORTED_VERSION'
  | 'INVALID_MANIFEST'
  | 'INVALID_DATA'
  /** Références brisées entre espaces, cartes, relations ou images. */
  | 'INCONSISTENT_REFERENCES'
  /** Données ou fichiers manquants (comptes différents du manifeste, image absente…). */
  | 'INCOMPLETE_ARCHIVE'
  | 'UNSUPPORTED_ENVIRONMENT'
  | 'RESTORE_IN_PROGRESS'
  /** Espace de stockage insuffisant : la base précédente est intacte. */
  | 'STORAGE_FULL'
  /** Échec pendant l'écriture : la transaction a été annulée, la base précédente est intacte. */
  | 'RESTORE_FAILED'

/** Problème précis relevé dans l'archive (pour l'affichage détaillé par l'interface). */
export interface RestoreIssue {
  message: string
  workspaceId?: string
  cardId?: string
  relationId?: string
  imageId?: string
}

export class RestoreError extends Error {
  readonly code: RestoreErrorCode
  /** Les premiers problèmes relevés (au plus RESTORE_LIMITS.maxIssues). */
  readonly issues: RestoreIssue[]
  /** Nombre total de problèmes relevés, y compris ceux qui ne figurent pas dans `issues`. */
  readonly issueCount: number

  constructor(
    code: RestoreErrorCode,
    message: string,
    issues: RestoreIssue[] = [],
    issueCount: number = issues.length,
  ) {
    super(message)
    this.name = 'RestoreError'
    this.code = code
    this.issues = issues
    this.issueCount = issueCount
  }
}

export function isRestoreError(error: unknown): error is RestoreError {
  return error instanceof RestoreError
}

export const RESTORE_LIMITS = {
  /** Nombre maximal de fichiers dans l'archive (limite du ZIP sans ZIP64, identique à l'export). */
  maxEntries: 0xffff,
  /** Taille décompressée maximale du manifeste. */
  maxManifestBytes: 8 * 1024 * 1024,
  /** Taille décompressée maximale de data.json. */
  maxDataBytes: 128 * 1024 * 1024,
  /** Taille maximale d'une image : celle qu'accepte l'application à l'import. */
  maxImageBytes: IMAGE_LIMITS.maxFileBytes,
  /** Somme des tailles décompressées déclarées (protection contre les archives piégées). */
  maxTotalBytes: 2 * 1024 * 1024 * 1024,
  /** Longueur maximale d'un nom de fichier dans l'archive. */
  maxPathLength: 512,
  /** Longueur maximale d'un identifiant. */
  maxIdLength: 200,
  /** Nombre maximal de problèmes détaillés conservés dans une erreur. */
  maxIssues: 50,
} as const

export type RestoreWarningCode =
  /** Image référencée mais absente de l'archive, conservée telle quelle (`allowMissingImages`). */
  | 'MISSING_IMAGE_KEPT'
  /** Image présente dans l'archive mais utilisée par aucune carte. */
  | 'UNREFERENCED_IMAGE'
  /** Fichier de l'archive inconnu de ce lecteur : ignoré. */
  | 'UNEXPECTED_ENTRY'
  /** Fichier du dossier d'images décrit par aucune entrée de data.json : ignoré. */
  | 'IMAGE_FILE_UNUSED'
  /** URL temporaire (blob:) dans un contenu : conservée telle quelle, comme à l'export. */
  | 'TEMPORARY_URL_IN_CONTENT'

/** Anomalie non bloquante : la restauration a lieu, l'interface peut l'afficher. */
export interface RestoreWarning {
  code: RestoreWarningCode
  message: string
  cardId?: string
  imageId?: string
}

/** Seul mode actuel : les données existantes sont remplacées. */
export type RestoreMode = 'replace'

export interface RestoreProgress {
  step: 'archive' | 'validation' | 'images' | 'database'
  done: number
  total: number
}

export interface RestoreOptions {
  mode?: RestoreMode
  /**
   * Si vrai, une image référencée par une carte mais absente de l'archive (déjà signalée
   * IMAGE_MISSING à l'export) n'empêche pas la restauration : la référence est conservée telle
   * quelle et un avertissement est produit. Par défaut, l'archive est refusée.
   */
  allowMissingImages?: boolean
  onProgress?: (progress: RestoreProgress) => void
}

/** Données validées, prêtes à être écrites : enregistrements propres (champs connus uniquement). */
export interface RestorePayload {
  workspaces: WorkspaceRecord[]
  cards: CardRecord[]
  relations: CardRelationRecord[]
  /** Images avec leur Blob, déjà lu et vérifié (somme de contrôle, format, taille). */
  images: ImageRecord[]
}

export interface PreparedRestore {
  mode: RestoreMode
  manifest: BackupManifest
  /** Ce que la restauration écrira. */
  counts: BackupCounts
  /** Anomalies non bloquantes relevées dans l'archive. */
  warnings: RestoreWarning[]
  /** Anomalies déjà signalées dans le manifeste par l'export qui a créé l'archive. */
  archiveWarnings: BackupWarning[]
  /** Données à écrire. Usage interne à `applyRestore`. */
  payload: RestorePayload
}

export interface RestoreReport {
  mode: RestoreMode
  manifest: BackupManifest
  /** Ce qui a été écrit dans la base. */
  restored: BackupCounts
  /** Ce que la base contenait avant, et qui a été remplacé. */
  replaced: BackupCounts
  warnings: RestoreWarning[]
  archiveWarnings: BackupWarning[]
}
