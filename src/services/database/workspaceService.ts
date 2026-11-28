import type { AccentColor, DeletionReport, WorkspaceRecord } from '../../types/models'
import { generateId, nowIso } from '../../utils/id'
import { db } from './db'
import { DataError, notFound } from './errors'
import { getCardImageIds, pruneUnreferencedImages } from './imageService'
import { findRelationIdsTouching, removeRelationsForCards } from './relationService'
import { LIMITS, cleanOptionalText, cleanRequiredText, parseAccentColor } from './validation'

export interface CreateWorkspaceInput {
  name: string
  description?: string
  color?: AccentColor
}

export interface UpdateWorkspaceInput {
  name?: string
  description?: string
  color?: AccentColor
}

export interface DeleteWorkspaceOptions {
  /** Obligatoire pour supprimer un espace qui contient des cartes. */
  deleteCards?: boolean
}

/** Ce que la suppression d'un espace détruirait : à afficher avant confirmation. */
export interface WorkspaceDeletionImpact {
  cardCount: number
  relationCount: number
}

export async function createWorkspace(input: CreateWorkspaceInput): Promise<WorkspaceRecord> {
  const now = nowIso()
  const record: WorkspaceRecord = {
    id: generateId(),
    name: cleanRequiredText(input.name, 'Le nom de l’espace', LIMITS.name),
    description: cleanOptionalText(input.description, 'La description', LIMITS.description),
    color: input.color ? parseAccentColor(input.color) : 'gold',
    createdAt: now,
    updatedAt: now,
  }
  await db.workspaces.add(record)
  return record
}

export async function getWorkspace(id: string): Promise<WorkspaceRecord | undefined> {
  return db.workspaces.get(id)
}

/** Espaces dans l'ordre de création (ordre stable pour la sidebar). */
export async function listWorkspaces(): Promise<WorkspaceRecord[]> {
  return db.workspaces.orderBy('createdAt').toArray()
}

export async function updateWorkspace(
  id: string,
  patch: UpdateWorkspaceInput,
): Promise<WorkspaceRecord> {
  return db.transaction('rw', db.workspaces, async () => {
    const existing = await db.workspaces.get(id)
    if (!existing) throw notFound('Espace', id)

    const changes: Partial<Pick<WorkspaceRecord, 'name' | 'description' | 'color'>> = {}
    if (patch.name !== undefined) {
      changes.name = cleanRequiredText(patch.name, 'Le nom de l’espace', LIMITS.name)
    }
    if (patch.description !== undefined) {
      changes.description = cleanOptionalText(
        patch.description,
        'La description',
        LIMITS.description,
      )
    }
    if (patch.color !== undefined) {
      changes.color = parseAccentColor(patch.color)
    }

    const updated: WorkspaceRecord = { ...existing, ...changes, updatedAt: nowIso() }
    await db.workspaces.put(updated)
    return updated
  })
}

export async function getWorkspaceDeletionImpact(id: string): Promise<WorkspaceDeletionImpact> {
  const cardIds = await db.cards.where('workspaceId').equals(id).primaryKeys()
  const relationIds = await findRelationIdsTouching(cardIds)
  return { cardCount: cardIds.length, relationCount: relationIds.length }
}

/**
 * Supprime un espace. S'il contient des cartes, la suppression est refusée
 * (WORKSPACE_NOT_EMPTY) sauf si `deleteCards: true`. Dans ce cas, les cartes et
 * toutes les relations qui les touchent (y compris vers d'autres espaces) sont
 * supprimées dans la même transaction.
 */
export async function deleteWorkspace(
  id: string,
  options: DeleteWorkspaceOptions = {},
): Promise<DeletionReport> {
  return db.transaction('rw', db.workspaces, db.cards, db.relations, db.images, async () => {
    const workspace = await db.workspaces.get(id)
    if (!workspace) throw notFound('Espace', id)

    const cardIds = await db.cards.where('workspaceId').equals(id).primaryKeys()
    if (cardIds.length > 0 && !options.deleteCards) {
      throw new DataError(
        'WORKSPACE_NOT_EMPTY',
        `L’espace « ${workspace.name} » contient ${cardIds.length} carte(s). Confirmez la suppression des cartes pour continuer.`,
      )
    }

    // Images utilisées par les cartes de l'espace : candidates au nettoyage une fois les cartes supprimées.
    const droppedImageIds = new Set<string>()
    await db.cards
      .where('workspaceId')
      .equals(id)
      .each((card) => {
        for (const imageId of getCardImageIds(card)) droppedImageIds.add(imageId)
      })

    const deletedRelations = await removeRelationsForCards(cardIds)
    await db.cards.bulkDelete(cardIds)
    await pruneUnreferencedImages(droppedImageIds)
    await db.workspaces.delete(id)

    return { deletedCards: cardIds.length, deletedRelations, promotedCards: 0 }
  })
}