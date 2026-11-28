import { AlertTriangle } from 'lucide-react'
import type { BackupWarning, BackupWarningCode } from '../../services/backup'

const WARNING_LABELS: Record<BackupWarningCode, string> = {
  IMAGE_MISSING: 'Image introuvable',
  IMAGE_UNREADABLE: 'Fichier image illisible',
  PARENT_CARD_MISSING: 'Carte parente introuvable',
  CARD_WORKSPACE_MISSING: 'Espace introuvable',
  RELATION_CARD_MISSING: 'Relation vers une carte introuvable',
  TEMPORARY_URL_IN_CONTENT: 'Adresse temporaire dans un contenu',
}

interface BackupWarningsProps {
  warnings: BackupWarning[]
}

/** Avertissements de l'export, jamais masqués : résumé visible, détail dans un bloc dépliable. */
export function BackupWarnings({ warnings }: BackupWarningsProps) {
  if (warnings.length === 0) return null

  return (
    <div className="rounded-xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm">
      <p className="flex items-start gap-3 text-ink">
        <AlertTriangle size={18} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
        <span>
          {warnings.length === 1
            ? 'La sauvegarde contient 1 anomalie.'
            : `La sauvegarde contient ${warnings.length} anomalies.`}{' '}
          <span className="text-muted">
            Les données concernées ont été exportées telles quelles, sans rien supprimer : certaines
            références (images, liens ou cartes) renvoient à des éléments qui n’existent plus.
          </span>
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
