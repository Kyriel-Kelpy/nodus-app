import type { CardSummary, Workspace } from '../types'

const now = Date.now()
const minutesAgo = (minutes: number): string =>
  new Date(now - minutes * 60_000).toISOString()

export const demoWorkspaces: Workspace[] = [
  {
    id: 'demo-ws-1',
    name: 'Lectures & recherches',
    description: 'Notes de lecture, citations et pistes à creuser.',
    cardCount: 24,
    updatedAt: minutesAgo(90),
    tone: 'gold',
  },
  {
    id: 'demo-ws-2',
    name: 'Projet d’écriture',
    description: 'Personnages, lieux et chronologie d’un univers en construction.',
    cardCount: 41,
    updatedAt: minutesAgo(60 * 26),
    tone: 'rose',
  },
  {
    id: 'demo-ws-3',
    name: 'Apprentissage',
    description: 'Cours, fiches de révision et exercices corrigés.',
    cardCount: 18,
    updatedAt: minutesAgo(60 * 24 * 4),
    tone: 'sky',
  },
  {
    id: 'demo-ws-4',
    name: 'Journal d’idées',
    description: 'Pensées brutes, à relier plus tard.',
    cardCount: 9,
    updatedAt: minutesAgo(60 * 24 * 12),
    tone: 'sage',
  },
]

export const demoRecentCards: CardSummary[] = [
  {
    id: 'demo-card-1',
    title: 'Plan du chapitre 3',
    excerpt: 'Trois scènes, un retournement et la première apparition du cartographe.',
    workspaceName: 'Projet d’écriture',
    connections: 6,
    lastViewedAt: minutesAgo(25),
  },
  {
    id: 'demo-card-2',
    title: 'Notes sur la mémoire associative',
    excerpt: 'Pourquoi relier une idée à plusieurs contextes la rend plus durable.',
    workspaceName: 'Lectures & recherches',
    connections: 4,
    lastViewedAt: minutesAgo(140),
  },
  {
    id: 'demo-card-3',
    title: 'Fiche : normalisation des schémas',
    excerpt: 'Formes normales, dépendances fonctionnelles et exemples.',
    workspaceName: 'Apprentissage',
    connections: 3,
    lastViewedAt: minutesAgo(60 * 22),
  },
  {
    id: 'demo-card-4',
    title: 'Idée : cartes imbriquées',
    excerpt: 'Une carte qui en contient d’autres, sans perdre ses propres liens.',
    workspaceName: 'Journal d’idées',
    connections: 2,
    lastViewedAt: minutesAgo(60 * 24 * 3),
  },
]

export const demoFavoriteCards: CardSummary[] = [
  demoRecentCards[0],
  {
    id: 'demo-card-5',
    title: 'Chronologie de l’univers',
    excerpt: 'Repères temporels, événements fondateurs et zones d’ombre.',
    workspaceName: 'Projet d’écriture',
    connections: 12,
    lastViewedAt: minutesAgo(60 * 24 * 6),
  },
]