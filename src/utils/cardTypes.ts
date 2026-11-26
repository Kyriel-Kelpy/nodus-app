import { CalendarDays, FileText, Lightbulb, Library, MapPin, User } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { CardType } from '../types/models'

interface CardTypeMeta {
  label: string
  icon: LucideIcon
}

/** Libellé français et icône de chaque type de carte. */
export const CARD_TYPE_META: Record<CardType, CardTypeMeta> = {
  note: { label: 'Note', icon: FileText },
  concept: { label: 'Concept', icon: Lightbulb },
  person: { label: 'Personne', icon: User },
  place: { label: 'Lieu', icon: MapPin },
  event: { label: 'Événement', icon: CalendarDays },
  resource: { label: 'Ressource', icon: Library },
}