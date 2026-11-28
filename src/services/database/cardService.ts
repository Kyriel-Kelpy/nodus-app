import type {
  AccentColor,
  CardContent,
  CardRecord,
  CardType,
  DeletionReport,
} from '../../types/models'
import { generateId, nowIso } from '../../utils/id'
import { db } from './db'
import { DataError, notFound } from './errors'
import { getCardImageIds, pruneUnreferencedImages } from './imageService'
import { removeRelationsForCards } from './relationService'
import { LIMITS, cleanOptionalText, cleanRequiredText, parseAccentColor, parseCardType } from './validation'

export interface CreateCardInput {
  workspaceId: string
  parentId?: string | null
  title: string
  description?: string
  content?: CardContent
  type?: CardType
  color?: AccentColor | null
  cover?: string | null
  isFavorite?: boolean
}

/** Champs modifiables. L'espace et le parent passent par `moveCard`. */
export type UpdateCardInput = Partial<
  Pick<CardRecord, 'title' | 'description' | 'content' | 'type' | 'color' | 'cover' | 'isFavorite'>
>

export interface MoveCardTarget {
  /** Nouveau parent, ou null pour faire de la carte une carte racine. */
  parentId: string | null
  /** Espace de destination (ignoré si un parent est donné : il impose son espace). */
  workspaceId?: string
}

/**
 * Sort des enfants d'une carte supprimée :
 * - 'promote' (défaut) : ils remontent d'un niveau (chez le parent de la carte supprimée) ;
 * - 'cascade' : ils sont supprimés avec tous leurs descendants.
 */
export type ChildrenStrategy = 'promote' | 'cascade'

export interface DeleteCardOptions {
  children?: ChildrenStrategy
}

// ---------------------------------------------------------------------------
// Helpers internes (à appeler dans une transaction incluant les tables utilisées)
// ---------------------------------------------------------------------------

async function requireCard(id: string): Promise<CardRecord> {
  const card = await db.cards.get(id)
  if (!card) throw notFound('Carte', id)
  return card
}

/** Refuse une couverture qui ne correspond à aucune image stockée. */
async function assertImageExists(imageId: string): Promise<void> {
  if ((await db.images.get(imageId)) === undefined) {
    throw new DataError('INVALID_INPUT', 'L’image de couverture est introuvable. Importez-la à nouveau.')
  }
}

async function touchWorkspace(workspaceId: string, at: string): Promise<void> {
  await db.workspaces.update(workspaceId, { updatedAt: at })
}

/** Tous les descendants d'une carte (enfants, petits-enfants…), sans la carte elle-même. */
async function collectDescendants(rootId: string): Promise<CardRecord[]> {
  const descendants: CardRecord[] = []
  const seen = new Set<string>([rootId])
  let frontier: string[] = [rootId]

  while (frontier.length > 0) {
    const children = await db.cards.where('parentId').anyOf(frontier).toArray()
    frontier = []
    for (const child of children) {
      if (!seen.has(child.id)) {
        seen.add(child.id)
        descendants.push(child)
        frontier.push(child.id)
      }
    }
  }
  return descendants
}

/** Remonte la chaîne des ancêtres du futur parent : si on retombe sur la carte, il y aurait un cycle. */
async function assertNoCycle(cardId: string, newParentId: string): Promise<void> {
  const visited = new Set<string>()
  let currentId: string | null = newParentId

  while (currentId !== null) {
    if (currentId === cardId) {
      throw new DataError(
        'HIERARCHY_CYCLE',
        'Déplacement impossible : une carte ne peut pas être placée dans l’un de ses descendants.',
      )
    }
    if (visited.has(currentId)) {
      throw new DataError('HIERARCHY_CYCLE', 'La hiérarchie existante contient déjà un cycle.')
    }
    visited.add(currentId)
    currentId = (await requireCard(currentId)).parentId
  }
}

// ---------------------------------------------------------------------------
// Lecture
// ---------------------------------------------------------------------------

export async function getCard(id: string): Promise<CardRecord | undefined> {
  return db.cards.get(id)
}

/** Toutes les cartes d'un espace, de la plus ancienne à la plus récente. */
export async function listCardsByWorkspace(workspaceId: string): Promise<CardRecord[]> {
  return db.cards.where('workspaceId').equals(workspaceId).sortBy('createdAt')
}

/** Cartes racines d'un espace (sans parent). */
export async function listRootCards(workspaceId: string): Promise<CardRecord[]> {
  return db.cards
    .where('workspaceId')
    .equals(workspaceId)
    .filter((card) => card.parentId === null)
    .sortBy('createdAt')
}

/** Enfants directs d'une carte. */
export async function listChildren(parentId: string): Promise<CardRecord[]> {
  return db.cards.where('parentId').equals(parentId).sortBy('createdAt')
}

/** Chemin de la racine jusqu'à la carte (incluse). Tableau vide si la carte n'existe pas. */
export async function getCardPath(cardId: string): Promise<CardRecord[]> {
  const path: CardRecord[] = []
  const visited = new Set<string>()
  let current = await db.cards.get(cardId)

  while (current && !visited.has(current.id)) {
    visited.add(current.id)
    path.unshift(current)
    current = current.parentId ? await db.cards.get(current.parentId) : undefined
  }
  return path
}

/** Cartes consultées, de la plus récente à la plus ancienne. */
export async function listRecentCards(limit = 10): Promise<CardRecord[]> {
  return db.cards.orderBy('lastViewedAt').reverse().limit(limit).toArray()
}

/** Favoris, du plus récemment modifié au plus ancien. */
export async function listFavoriteCards(limit = 100): Promise<CardRecord[]> {
  return db.cards
    .orderBy('updatedAt')
    .reverse()
    .filter((card) => card.isFavorite)
    .limit(limit)
    .toArray()
}

export interface SearchCardsOptions {
  /** Carte à écarter des résultats (ex. la carte depuis laquelle on cherche). */
  excludeId?: string
  limit?: number
}

/** Minuscules sans accents : « Événement » et « evenement » se retrouvent. */
function normalizeForSearch(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/**
 * Recherche de cartes par titre ou résumé, tous espaces confondus. Tous les mots saisis doivent
 * apparaître. Titres commençant par la saisie d'abord, puis titres la contenant, puis résumés ;
 * à égalité, la carte modifiée le plus récemment passe en premier. Sans saisie : les plus récentes.
 */
export async function searchCards(
  query: string,
  options: SearchCardsOptions = {},
): Promise<CardRecord[]> {
  const { excludeId, limit = 30 } = options
  const normalizedQuery = normalizeForSearch(query).trim()
  const terms = normalizedQuery.split(/\s+/).filter(Boolean)

  if (terms.length === 0) {
    return db.cards
      .orderBy('updatedAt')
      .reverse()
      .filter((card) => card.id !== excludeId)
      .limit(limit)
      .toArray()
  }

  const matches: Array<{ card: CardRecord; rank: number }> = []
  await db.cards.each((card) => {
    if (card.id === excludeId) return
    const title = normalizeForSearch(card.title)
    const haystack = `${title} ${normalizeForSearch(card.description)}`
    if (!terms.every((term) => haystack.includes(term))) return
    const rank = title.startsWith(normalizedQuery)
      ? 0
      : terms.every((term) => title.includes(term))
        ? 1
        : 2
    matches.push({ card, rank })
  })

  matches.sort((a, b) => a.rank - b.rank || b.card.updatedAt.localeCompare(a.card.updatedAt))
  return matches.slice(0, limit).map((match) => match.card)
}

// ---------------------------------------------------------------------------
// Écriture
// ---------------------------------------------------------------------------

export async function createCard(input: CreateCardInput): Promise<CardRecord> {
  const title = cleanRequiredText(input.title, 'Le titre de la carte', LIMITS.title)
  const description = cleanOptionalText(input.description, 'La description', LIMITS.description)
  const type = input.type ? parseCardType(input.type) : 'note'
  const color = input.color ? parseAccentColor(input.color) : null
  const parentId = input.parentId ?? null

  return db.transaction('rw', db.workspaces, db.cards, db.images, async () => {
    const workspace = await db.workspaces.get(input.workspaceId)
    if (!workspace) throw notFound('Espace', input.workspaceId)
    if (input.cover) await assertImageExists(input.cover)

    if (parentId !== null) {
      const parent = await requireCard(parentId)
      if (parent.workspaceId !== workspace.id) {
        throw new DataError(
          'WORKSPACE_MISMATCH',
          'Une carte doit appartenir au même espace que sa carte parente.',
        )
      }
    }

    const now = nowIso()
    const record: CardRecord = {
      id: generateId(),
      workspaceId: workspace.id,
      parentId,
      title,
      description,
      content: input.content ?? null,
      type,
      color,
      cover: input.cover ?? null,
      isFavorite: input.isFavorite ?? false,
      createdAt: now,
      updatedAt: now,
      lastViewedAt: null,
    }
    await db.cards.add(record)
    await touchWorkspace(workspace.id, now)
    return record
  })
}

/** Modifie les champs de contenu. Met à jour `updatedAt` de la carte et de son espace. */
export async function updateCard(id: string, patch: UpdateCardInput): Promise<CardRecord> {
  return db.transaction('rw', db.workspaces, db.cards, db.images, async () => {
    const existing = await requireCard(id)
    // Une couverture inchangée n'est pas revérifiée : une carte dont l'image a disparu reste modifiable.
    if (patch.cover && patch.cover !== existing.cover) await assertImageExists(patch.cover)

    const changes: Partial<CardRecord> = {}
    if (patch.title !== undefined) {
      changes.title = cleanRequiredText(patch.title, 'Le titre de la carte', LIMITS.title)
    }
    if (patch.description !== undefined) {
      changes.description = cleanOptionalText(
        patch.description,
        'La description',
        LIMITS.description,
      )
    }
    if (patch.content !== undefined) changes.content = patch.content
    if (patch.type !== undefined) changes.type = parseCardType(patch.type)
    if (patch.color !== undefined) {
      changes.color = patch.color === null ? null : parseAccentColor(patch.color)
    }
    if (patch.cover !== undefined) changes.cover = patch.cover
    if (patch.isFavorite !== undefined) changes.isFavorite = patch.isFavorite

    const now = nowIso()
    const updated: CardRecord = { ...existing, ...changes, updatedAt: now }
    await db.cards.put(updated)
    await touchWorkspace(updated.workspaceId, now)

    // Images que la carte n'utilise plus : supprimées seulement si aucune autre carte ne les référence.
    const stillUsed = new Set(getCardImageIds(updated))
    await pruneUnreferencedImages(getCardImageIds(existing).filter((imageId) => !stillUsed.has(imageId)))
    return updated
  })
}

/**
 * Déplace une carte dans la hiérarchie (et éventuellement dans un autre espace).
 * Refuse : parent = soi-même, cycle, parent d'un autre espace que la destination.
 * Si l'espace change, tous les descendants suivent.
 */
export async function moveCard(cardId: string, target: MoveCardTarget): Promise<CardRecord> {
  return db.transaction('rw', db.workspaces, db.cards, async () => {
    const card = await requireCard(cardId)
    const { parentId } = target

    if (parentId === cardId) {
      throw new DataError('SELF_PARENT', 'Une carte ne peut pas être son propre parent.')
    }

    let workspaceId = target.workspaceId ?? card.workspaceId

    if (parentId !== null) {
      const parent = await requireCard(parentId)
      if (target.workspaceId !== undefined && target.workspaceId !== parent.workspaceId) {
        throw new DataError(
          'WORKSPACE_MISMATCH',
          'L’espace de destination doit être celui de la carte parente.',
        )
      }
      workspaceId = parent.workspaceId
      await assertNoCycle(card.id, parentId)
    } else if (workspaceId !== card.workspaceId) {
      const destination = await db.workspaces.get(workspaceId)
      if (!destination) throw notFound('Espace', workspaceId)
    }

    const now = nowIso()
    const moved: CardRecord = { ...card, parentId, workspaceId, updatedAt: now }
    await db.cards.put(moved)

    if (workspaceId !== card.workspaceId) {
      const descendants = await collectDescendants(card.id)
      await db.cards.bulkPut(
        descendants.map((descendant) => ({ ...descendant, workspaceId, updatedAt: now })),
      )
      await touchWorkspace(card.workspaceId, now)
    }
    await touchWorkspace(workspaceId, now)
    return moved
  })
}

/** Enregistre une consultation. Ne modifie pas `updatedAt` : consulter n'est pas modifier. */
export async function markCardViewed(id: string): Promise<void> {
  const updated = await db.cards.update(id, { lastViewedAt: nowIso() })
  if (updated === 0) throw notFound('Carte', id)
}

/**
 * Supprime une carte, toutes ses relations, et traite ses enfants selon
 * `options.children` ('promote' par défaut, 'cascade' pour tout supprimer).
 */
export async function deleteCard(
  cardId: string,
  options: DeleteCardOptions = {},
): Promise<DeletionReport> {
  const strategy: ChildrenStrategy = options.children ?? 'promote'

  return db.transaction('rw', db.workspaces, db.cards, db.relations, db.images, async () => {
    const card = await requireCard(cardId)
    const now = nowIso()

    let removedIds: string[]
    let removedCards: CardRecord[]
    let promotedCards = 0

    if (strategy === 'cascade') {
      const descendants = await collectDescendants(card.id)
      removedCards = [card, ...descendants]
      removedIds = removedCards.map((removed) => removed.id)
    } else {
      removedCards = [card]
      promotedCards = await db.cards
        .where('parentId')
        .equals(card.id)
        .modify({ parentId: card.parentId, updatedAt: now })
      removedIds = [card.id]
    }

    const deletedRelations = await removeRelationsForCards(removedIds)
    await db.cards.bulkDelete(removedIds)
    await touchWorkspace(card.workspaceId, now)

    // Images des cartes supprimées : retirées si plus aucune carte ne les utilise.
    await pruneUnreferencedImages(removedCards.flatMap((removed) => getCardImageIds(removed)))

    return { deletedCards: removedIds.length, deletedRelations, promotedCards }
  })
}