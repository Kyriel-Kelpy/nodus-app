import { AlertTriangle } from 'lucide-react'
import type { RestoreWarning, RestoreWarningCode } from '../../services/backup'
import { pluralize } from '../../utils/pluralize'

const WARNING_LABELS: Record<RestoreWarningCode, string> = {
  MISSING_IMAGE_KEPT: 'Image manquante',
  UNREFERENCED_IMAGE: 'Image inutilisée',
  UNEXPECTED_ENTRY: 'Fichier ignoré',
  IMAGE_FILE_UNUSED: 'Fichier image ignoré',
  TEMPORARY_URL_IN_CONTENT: 'Adresse temporaire dans un contenu',
}

interface RestoreWarningsProps {
  warnings: RestoreWarning[]
}

/** Avertissements non bloquants de la restauration : résumé visible, détail dans un bloc dépliable. */
export function RestoreWarnings({ warnings }: RestoreWarningsProps) {
  if (warnings.length === 0) return null
  const missingImages = warnings.filter((warning) => warning.code === 'MISSING_IMAGE_KEPT').length

  return (
    <div className="rounded-xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm">
      <p className="flex items-start gap-3 text-ink">
        <AlertTriangle size={18} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
        <span>
          {warnings.length === 1 ? '1 point d’attention.' : `${warnings.length} points d’attention.`}{' '}
          {missingImages > 0 && (
            <span className="text-muted">
              {pluralize(missingImages, 'image manque', 'images manquent')} dans cette sauvegarde : les
              cartes concernées s’afficheront avec un espace réservé « Image introuvable ». Le reste
              est restauré normalement.
            </span>
          )}
        </span>
      </p>
      <details className="mt-3 pl-8">
        <summary className="cursor-pointer text-gold hover:text-gold-strong">
          Consulter le détail
        </summary>
        <ul className="mt-3 space-y-2">
          {warnings.map((warning, index) => (
            <li key={`${warning.code}-${index}`} className="break-words text-muted">
              <span className="font-medium text-ink">{WARNING_LABELS[warning.code]}</span>
              {' — '}
              {warning.message}
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}
