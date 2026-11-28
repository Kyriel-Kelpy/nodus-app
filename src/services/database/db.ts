import { Dexie } from 'dexie'
import type { Table } from 'dexie'
import type {
  CardRecord,
  CardRelationRecord,
  ImageRecord,
  WorkspaceRecord,
} from '../../types/models'

export const DB_NAME = 'nodus'

export type NodusDatabase = Dexie & {
  workspaces: Table<WorkspaceRecord, string>
  cards: Table<CardRecord, string>
  relations: Table<CardRelationRecord, string>
  images: Table<ImageRecord, string>
}

export const db = new Dexie(DB_NAME) as NodusDatabase

/*
 * Version 1.
 *
 * - `id` : clé primaire (UUID fourni par le code).
 * - `cards.parentId` : index des enfants. Les cartes racines (parentId = null)
 *   ne sont pas dans cet index (null n'est pas une clé IndexedDB) : elles sont
 *   lues avec un filtre sur `workspaceId`.
 * - `cards.lastViewedAt` : index des « récemment consultées ». Les cartes jamais
 *   consultées (null) en sont absentes, ce qui est le comportement voulu.
 * - `relations.&[sourceCardId+targetCardId]` : index UNIQUE, filet de sécurité
 *   contre les doublons dans un même sens (le service bloque aussi le sens inverse).
 * - Les booléens (isFavorite) ne sont pas indexables : filtrés en mémoire.
 *
 * ÉVOLUTIONS FUTURES : ne jamais modifier la version 1. Ajouter une version
 * supplémentaire, avec une migration si les données existantes sont touchées :
 *
 *   db.version(2)
 *     .stores({ cards: 'id, workspaceId, parentId, type, lastViewedAt, updatedAt, nouvelIndex' })
 *     .upgrade(async (tx) => {
 *       await tx.table('cards').toCollection().modify((card) => {
 *         card.nouveauChamp = valeurParDefaut
 *       })
 *     })
 *
 * Seules les tables dont l'index change doivent être redéclarées.
 */
db.version(1).stores({
  workspaces: 'id, createdAt, updatedAt',
  cards: 'id, workspaceId, parentId, type, lastViewedAt, updatedAt',
  relations: 'id, sourceCardId, targetCardId, &[sourceCardId+targetCardId]',
})

/*
 * Version 2 : images locales.
 *
 * Ajoute uniquement la table `images` (aucune donnée existante n'est touchée, donc pas de `upgrade`).
 * - `hash` : index UNIQUE (SHA-256 du fichier d'origine) pour ne stocker qu'une fois la même image.
 *   Les enregistrements sans hash (null) ne figurent pas dans cet index.
 * - `createdAt` : sert au nettoyage des images abandonnées (délai de grâce).
 */
db.version(2).stores({
  images: 'id, &hash, createdAt',
})
