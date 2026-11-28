import { collectContentImageIds } from '../services/database/imageService'
import type { CardContent } from '../types/models'

/** Parcourt récursivement un document TipTap (JSON) et accumule son texte. */
function collectText(node: unknown, parts: string[]): void {
  if (typeof node !== 'object' || node === null) return
  const { text, content } = node as { text?: unknown; content?: unknown }

  if (typeof text === 'string') {
    parts.push(text)
    return
  }
  if (Array.isArray(content)) {
    for (const child of content) collectText(child, parts)
  }
  // Fin de bloc, saut de ligne, etc. : une espace évite de coller les mots.
  parts.push(' ')
}

/** Texte brut d'un contenu TipTap, espaces normalisées. Chaîne vide si aucun texte. */
export function richTextToPlainText(content: CardContent): string {
  if (content === null) return ''
  const parts: string[] = []
  collectText(content, parts)
  return parts.join('').replace(/\s+/g, ' ').trim()
}

/** Vide = ni texte, ni image (une carte contenant seulement une image a du contenu). */
export function isRichTextEmpty(content: CardContent): boolean {
  return richTextToPlainText(content) === '' && collectContentImageIds(content).length === 0
}

/** Aperçu court, coupé à une limite de mot et terminé par « … » s'il est tronqué. */
export function getContentPreview(content: CardContent, maxLength = 160): string {
  const text = richTextToPlainText(content)
  if (text.length <= maxLength) return text

  const cut = text.slice(0, maxLength)
  const lastSpace = cut.lastIndexOf(' ')
  const trimmed = lastSpace > maxLength * 0.6 ? cut.slice(0, lastSpace) : cut
  return `${trimmed.trimEnd()}…`
}