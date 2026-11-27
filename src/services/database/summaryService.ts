import type { CardSummary, Workspace } from '../../types'
import type { CardRecord } from '../../types/models'
import { getContentPreview } from '../../utils/richText'
import { listFavoriteCards, listRecentCards } from './cardService'
import { db } from './db'
import { countRelationsForCard } from './relationService'

/** Espaces + nombre de cartes, pour la sidebar et le tableau de bord. */
export async function getWorkspaceSummaries(): Promise<Workspace[]> {
  const records = await db.workspaces.orderBy('createdAt').toArray()
  const counts = await Promise.all(
    records.map((record) => db.cards.where('workspaceId').equals(record.id).count()),
  )

  return records.map((record, index) => ({
    id: record.id,
    name: record.name,
    description: record.description,
    cardCount: counts[index] ?? 0,
    updatedAt: record.updatedAt,
    tone: record.color,
  }))
}

async function toCardSummaries(cards: CardRecord[]): Promise<CardSummary[]> {
  if (cards.length === 0) return []

  const workspaceIds = [...new Set(cards.map((card) => card.workspaceId))]
  const workspaces = await db.workspaces.bulkGet(workspaceIds)
  const workspaceNames = new Map<string, string>()
  workspaces.forEach((workspace) => {
    if (workspace) workspaceNames.set(workspace.id, workspace.name)
  })

  const connections = await Promise.all(cards.map((card) => countRelationsForCard(card.id)))

  return cards.map((card, index) => ({
    id: card.id,
    title: card.title,
    // Résumé s'il existe, sinon le début du contenu.
    excerpt: card.description || getContentPreview(card.content, 140),
    workspaceName: workspaceNames.get(card.workspaceId) ?? '',
    connections: connections[index] ?? 0,
    lastViewedAt: card.lastViewedAt ?? card.updatedAt,
  }))
}

export async function getRecentCardSummaries(limit = 10): Promise<CardSummary[]> {
  return toCardSummaries(await listRecentCards(limit))
}

export async function getFavoriteCardSummaries(limit = 100): Promise<CardSummary[]> {
  return toCardSummaries(await listFavoriteCards(limit))
}