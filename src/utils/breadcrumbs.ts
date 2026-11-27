import type { BreadcrumbItem } from '../types'

const SEGMENT_LABELS: Record<string, string> = {
  espaces: 'Espaces',
  favoris: 'Favoris',
  parametres: 'Paramètres',
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

export interface RouteIds {
  workspaceId?: string
  cardId?: string
}

/** Identifiants présents dans l'adresse, pour que le fil d'Ariane puisse retrouver les noms. */
export function getRouteIds(pathname: string): RouteIds {
  const [first, second] = pathname.split('/').filter(Boolean)
  if (first === 'espaces' && second) return { workspaceId: safeDecode(second) }
  if (first === 'cartes' && second && second !== 'nouvelle') return { cardId: safeDecode(second) }
  return {}
}

export interface BreadcrumbNames {
  /** Espace à afficher dans le chemin d'une carte (espace de la carte). */
  workspace?: { id: string; name: string }
  /** Libellé de la page d'un espace tant que son nom n'est pas connu (« … », « Espace introuvable »). */
  workspaceLabel?: string
  /** Titre de la carte, ou libellé de remplacement (« … », « Carte introuvable »). */
  cardLabel?: string
}

export function buildBreadcrumbs(pathname: string, names: BreadcrumbNames = {}): BreadcrumbItem[] {
  const segments = pathname.split('/').filter(Boolean)
  if (segments.length === 0) return [{ label: 'Accueil' }]

  const home: BreadcrumbItem = { label: 'Accueil', to: '/' }
  const spaces: BreadcrumbItem = { label: 'Espaces', to: '/espaces' }
  const [first, second, third] = segments

  if (first === 'espaces' && second && segments.length === 2) {
    return [home, spaces, { label: names.workspace?.name ?? names.workspaceLabel ?? '…' }]
  }

  if (first === 'cartes' && second === 'nouvelle' && segments.length === 2) {
    return [home, spaces, { label: 'Nouvelle carte' }]
  }

  if (first === 'cartes' && second && (segments.length === 2 || (segments.length === 3 && third === 'modifier'))) {
    const trail: BreadcrumbItem[] = [home, spaces]
    if (names.workspace) {
      trail.push({ label: names.workspace.name, to: `/espaces/${encodeURIComponent(names.workspace.id)}` })
    }
    const cardLabel = names.cardLabel ?? '…'
    if (third === 'modifier') {
      trail.push({ label: cardLabel, to: `/cartes/${second}` }, { label: 'Modifier' })
    } else {
      trail.push({ label: cardLabel })
    }
    return trail
  }

  // Autres pages (Espaces, Favoris, Paramètres, adresses inconnues).
  const items: BreadcrumbItem[] = [home]
  let path = ''
  segments.forEach((segment, index) => {
    path += `/${segment}`
    items.push({
      label: SEGMENT_LABELS[segment] ?? safeDecode(segment),
      to: index === segments.length - 1 ? undefined : path,
    })
  })
  return items
}