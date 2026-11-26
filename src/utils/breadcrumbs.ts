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

export function buildBreadcrumbs(pathname: string): BreadcrumbItem[] {
  const segments = pathname.split('/').filter(Boolean)
  if (segments.length === 0) return [{ label: 'Accueil' }]

  const items: BreadcrumbItem[] = [{ label: 'Accueil', to: '/' }]
  let path = ''
  segments.forEach((segment, index) => {
    path += `/${segment}`
    const isLast = index === segments.length - 1
    items.push({
      label: SEGMENT_LABELS[segment] ?? safeDecode(segment),
      to: isLast ? undefined : path,
    })
  })
  return items
}