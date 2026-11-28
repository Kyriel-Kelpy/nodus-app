import { db } from './db'
import { IMAGE_LIMITS, collectContentImageIds, getCardImageIds } from './imageService'

export interface IntegrityReport {
  ok: boolean
  issues: string[]
  counts: { workspaces: number; cards: number; relations: number; images: number }
}

/** Contrôle l'ensemble de la base. Lecture seule : ne corrige rien. */
export async function checkIntegrity(): Promise<IntegrityReport> {
  const [workspaces, cards, relations] = await Promise.all([
    db.workspaces.toArray(),
    db.cards.toArray(),
    db.relations.toArray(),
  ])

  // Lecture par index uniquement : on n'a pas besoin de charger le contenu binaire des images.
  const [imageIdList, imageDateList] = await db.transaction('r', db.images, () =>
    Promise.all([
      db.images.orderBy('createdAt').primaryKeys(),
      db.images.orderBy('createdAt').keys(),
    ]),
  )
  const imageIds = new Set(imageIdList)

  const workspaceIds = new Set(workspaces.map((workspace) => workspace.id))
  const cardsById = new Map(cards.map((card) => [card.id, card] as const))
  const issues: string[] = []

  for (const card of cards) {
    const label = `Carte « ${card.title} » (${card.id})`

    if (!workspaceIds.has(card.workspaceId)) {
      issues.push(`${label} : espace introuvable (${card.workspaceId}).`)
    }

    if (card.parentId !== null) {
      const parent = cardsById.get(card.parentId)
      if (!parent) {
        issues.push(`${label} : carte parente introuvable (${card.parentId}).`)
      } else if (parent.workspaceId !== card.workspaceId) {
        issues.push(`${label} : parent situé dans un autre espace.`)
      }
    }

    if (card.cover && !imageIds.has(card.cover)) {
      issues.push(`${label} : image de couverture introuvable (${card.cover}).`)
    }
    for (const imageId of collectContentImageIds(card.content)) {
      if (!imageIds.has(imageId)) {
        issues.push(`${label} : image du contenu introuvable (${imageId}).`)
      }
    }

    const visited = new Set<string>([card.id])
    let cursor = card.parentId
    while (cursor !== null) {
      if (visited.has(cursor)) {
        issues.push(`${label} : cycle hiérarchique détecté.`)
        break
      }
      visited.add(cursor)
      cursor = cardsById.get(cursor)?.parentId ?? null
    }
  }

  const seenPairs = new Set<string>()
  for (const relation of relations) {
    const label = `Relation ${relation.id}`
    if (relation.sourceCardId === relation.targetCardId) {
      issues.push(`${label} : carte reliée à elle-même.`)
    }
    if (!cardsById.has(relation.sourceCardId)) {
      issues.push(`${label} : carte source introuvable (${relation.sourceCardId}).`)
    }
    if (!cardsById.has(relation.targetCardId)) {
      issues.push(`${label} : carte cible introuvable (${relation.targetCardId}).`)
    }
    const pairKey = [relation.sourceCardId, relation.targetCardId].sort().join('|')
    if (seenPairs.has(pairKey)) {
      issues.push(`${label} : paire de cartes déjà reliée (doublon).`)
    } else {
      seenPairs.add(pairKey)
    }
  }

  // Images non référencées depuis plus que le délai de grâce : le nettoyage aurait dû les retirer.
  const referencedImageIds = new Set(cards.flatMap((card) => getCardImageIds(card)))
  const orphanCutoff = new Date(Date.now() - IMAGE_LIMITS.orphanGraceMs).toISOString()
  imageIdList.forEach((imageId, index) => {
    const createdAt = String(imageDateList[index])
    if (!referencedImageIds.has(imageId) && createdAt < orphanCutoff) {
      issues.push(`Image ${imageId} : non référencée depuis plus de 24 h (sera supprimée au prochain nettoyage).`)
    }
  })

  return {
    ok: issues.length === 0,
    issues,
    counts: {
      workspaces: workspaces.length,
      cards: cards.length,
      relations: relations.length,
      images: imageIdList.length,
    },
  }
}