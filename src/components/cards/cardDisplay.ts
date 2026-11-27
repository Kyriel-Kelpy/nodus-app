import type { CardRecord } from '../../types/models'

/** Données d'affichage d'une carte, préparées par `CardCollection`. */
export interface CardDisplayProps {
  card: CardRecord
  /** Aperçu du contenu (ou du résumé à défaut). Vide si la carte est vide. */
  preview: string
  /** Indication de parenté (« Dans « X » »), ou null pour une carte racine. */
  parentLabel: string | null
}