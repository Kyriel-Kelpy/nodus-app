export type WorkspaceTone = 'gold' | 'sage' | 'sky' | 'rose'

export interface Workspace {
  id: string
  name: string
  description: string
  cardCount: number
  /** Date ISO de dernière modification. */
  updatedAt: string
  tone: WorkspaceTone
}

export interface CardSummary {
  id: string
  title: string
  excerpt: string
  workspaceName: string
  connections: number
  /** Date ISO de dernière consultation. */
  lastViewedAt: string
}

export interface BreadcrumbItem {
  label: string
  /** Absent pour la page courante. */
  to?: string
}