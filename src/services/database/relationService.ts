import type { CardRecord, CardRelationRecord } from '../../types/models'
import { generateId, nowIso } from '../../utils/id'
import { db } from './db'
import { DataError, notFound } from './errors'
import { LIMITS, cleanOptionalText } from './validation'

export interface CreateRelationInput {
  sourceCardId: string
  targetCardId: string
  label?: string
}

export type RelationDirection = 'outgoing' | 'incoming'

export interface RelatedCard {
  relation: CardRelationRecord
  card: CardRecord
  /** Vu depuis la carte consultée : « outgoing » si elle est la source. */
  direction: RelationDirection
}

async function findRelationBetween(
  firstId: string,
  secondId: string,
): Promise<CardRelationRecord | undefined> {
  const direct = await db.relations
    .where('[sourceCardId+targetCardId]')
    .equals([firstId, secondId])
    .first()
  if (direct) return direct
  return db.relations.where('[sourceCardId+targetCardId]').equals([secondId, firstId]).first()
}

/** Crée une relation. Refuse l'auto-relation, les cartes inconnues et les doublons (dans les deux sens). */
export async function createRelation(input: CreateRelationInput): Promise<CardRelationRecord> {
  const { sourceCardId, targetCardId } = input
  if (sourceCardId === targetCardId) {
    throw new DataError('SELF_RELATION', 'Une carte ne peut pas être reliée à elle-même.')
  }
  const label = cleanOptionalText(input.label, 'Le libellé', LIMITS.label)

  return db.transaction('rw', db.cards, db.relations, async () => {
    const source = await db.cards.get(sourceCardId)
    if (!source) throw notFound('Carte', sourceCardId)
    const target = await db.cards.get(targetCardId)
    if (!target) throw notFound('Carte', targetCardId)

    if (await findRelationBetween(sourceCardId, targetCardId)) {
      throw new DataError('DUPLICATE_RELATION', 'Ces deux cartes sont déjà reliées.')
    }

    const record: CardRelationRecord = {
      id: generateId(),
      sourceCardId,
      targetCardId,
      label,
      createdAt: nowIso(),
    }
    await db.relations.add(record)
    return record
  })
}

export async function getRelation(id: string): Promise<CardRelationRecord | undefined> {
  return db.relations.get(id)
}

/** Toutes les relations d'une carte, dans les deux sens, de la plus ancienne à la plus récente. */
export async function listRelationsForCard(cardId: string): Promise<CardRelationRecord[]> {
  const [outgoing, incoming] = await Promise.all([
    db.relations.where('sourceCardId').equals(cardId).toArray(),
    db.relations.where('targetCardId').equals(cardId).toArray(),
  ])
  return [...outgoing, ...incoming].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

/** Les cartes reliées à une carte, avec la relation correspondante. */
export async function getRelatedCards(cardId: string): Promise<RelatedCard[]> {
  const relations = await listRelationsForCard(cardId)
  const otherIds = relations.map((relation) =>
    relation.sourceCardId === cardId ? relation.targetCardId : relation.sourceCardId,
  )
  const cards = await db.cards.bulkGet(otherIds)

  const related: RelatedCard[] = []
  relations.forEach((relation, index) => {
    const card = cards[index]
    if (card) {
      related.push({
        relation,
        card,
        direction: relation.sourceCardId === cardId ? 'outgoing' : 'incoming',
      })
    }
  })
  return related
}

export async function countRelationsForCard(cardId: string): Promise<number> {
  const [asSource, asTarget] = await Promise.all([
    db.relations.where('sourceCardId').equals(cardId).count(),
    db.relations.where('targetCardId').equals(cardId).count(),
  ])
  return asSource + asTarget
}

export async function updateRelationLabel(
  id: string,
  label: string,
): Promise<CardRelationRecord> {
  const cleaned = cleanOptionalText(label, 'Le libellé', LIMITS.label)
  return db.transaction('rw', db.relations, async () => {
    const existing = await db.relations.get(id)
    if (!existing) throw notFound('Relation', id)
    const updated: CardRelationRecord = { ...existing, label: cleaned }
    await db.relations.put(updated)
    return updated
  })
}

export async function deleteRelation(id: string): Promise<void> {
  await db.relations.delete(id)
}

/**
 * Identifiants des relations touchant au moins une des cartes données.
 * À appeler dans une transaction si le résultat sert à supprimer.
 */
export async function findRelationIdsTouching(cardIds: string[]): Promise<string[]> {
  if (cardIds.length === 0) return []
  const [asSource, asTarget] = await Promise.all([
    db.relations.where('sourceCardId').anyOf(cardIds).primaryKeys(),
    db.relations.where('targetCardId').anyOf(cardIds).primaryKeys(),
  ])
  return [...new Set([...asSource, ...asTarget])]
}

/**
 * Supprime les relations touchant les cartes données et retourne leur nombre.
 * Usage interne : doit être appelé dans une transaction incluant `relations`.
 */
export async function removeRelationsForCards(cardIds: string[]): Promise<number> {
  const relationIds = await findRelationIdsTouching(cardIds)
  await db.relations.bulkDelete(relationIds)
  return relationIds.length
}