import type { WorkspaceTone } from './index'

/** Palette partagée entre espaces et cartes (identique aux tons d'affichage). */
export type AccentColor = WorkspaceTone
export const ACCENT_COLORS: readonly AccentColor[] = ['gold', 'sage', 'sky', 'rose']

export const CARD_TYPES = ['note', 'concept', 'person', 'place', 'event', 'resource'] as const
export type CardType = (typeof CARD_TYPES)[number]

/** Contenu riche (JSON TipTap). Null tant que la carte n'a pas de contenu. */
export type CardContent = Record<string, unknown> | null

export interface WorkspaceRecord {
  id: string
  name: string
  description: string
  color: AccentColor
  /** Dates ISO 8601 (UTC). */
  createdAt: string
  updatedAt: string
}

export interface CardRecord {
  id: string
  workspaceId: string
  /** Carte contenante, ou null pour une carte racine. */
  parentId: string | null
  title: string
  description: string
  content: CardContent
  type: CardType
  color: AccentColor | null
  /** Identifiant d'une image de la table `images`, ou null. */
  cover: string | null
  isFavorite: boolean
  createdAt: string
  updatedAt: string
  /** Null tant que la carte n'a jamais été consultée. */
  lastViewedAt: string | null
}

/** Lien entre deux cartes, indépendant de l'imbrication. */
export interface CardRelationRecord {
  id: string
  sourceCardId: string
  targetCardId: string
  label: string
  createdAt: string
}

/**
 * Image stockée localement (table `images`). Les cartes la référencent par son `id`
 * (`CardRecord.cover` et nœuds `image` du contenu TipTap), jamais par une URL.
 */
export interface ImageRecord {
  id: string
  blob: Blob
  mimeType: string
  /** Taille du blob stocké, en octets. */
  size: number
  width: number
  height: number
  /** SHA-256 (hexadécimal) du fichier d'origine : sert au dédoublonnage. Null si indisponible. */
  hash: string | null
  /** Création ou dernière réutilisation (dédoublonnage) : point de départ du délai de grâce. */
  createdAt: string
}

export interface DeletionReport {
  deletedCards: number
  deletedRelations: number
  /** Cartes enfants remontées d'un niveau (stratégie « promote »). */
  promotedCards: number
}