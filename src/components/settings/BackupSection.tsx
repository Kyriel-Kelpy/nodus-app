import { AlertTriangle, CheckCircle2, Download } from 'lucide-react'
import { useState } from 'react'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { useBackupSummary } from '../../hooks/useBackupSummary'
import { createBackup } from '../../services/backup'
import type { BackupProgress, BackupResult } from '../../services/backup'
import { describeError } from '../../utils/describeError'
import { downloadBlob } from '../../utils/downloadBlob'
import { formatFileSize } from '../../utils/formatFileSize'
import { pluralize } from '../../utils/pluralize'
import { Button } from '../common/Button'
import { BackupWarnings } from './BackupWarnings'

interface ExportOutcome {
  fileName: string
  size: number
  manifest: BackupResult['manifest']
  warnings: BackupResult['warnings']
}

const STATS = [
  { key: 'workspaces', label: 'Espaces' },
  { key: 'cards', label: 'Cartes' },
  { key: 'relations', label: 'Relations' },
  { key: 'images', label: 'Images' },
] as const

function describeProgress(progress: BackupProgress | null): string {
  if (!progress || progress.step === 'database') return 'Lecture des données…'
  if (progress.step === 'images') {
    return progress.total === 0
      ? 'Préparation de l’archive…'
      : `Préparation des images (${Math.min(progress.done + 1, progress.total)} sur ${progress.total})…`
  }
  return 'Création de l’archive…'
}

/** Part de travail accomplie (0 à 1), ou null quand elle n'est pas mesurable. */
function progressRatio(progress: BackupProgress | null): number | null {
  if (progress?.step !== 'images' || progress.total === 0) return null
  return progress.done / progress.total
}

/** Export de l'intégralité des données dans une archive ZIP téléchargée par l'utilisateur. */
export function BackupSection() {
  const summary = useBackupSummary()
  const [progress, setProgress] = useState<BackupProgress | null>(null)
  const [outcome, setOutcome] = useState<ExportOutcome | null>(null)

  // Tout se passe dans l'action : `useAsyncAction` ignore un second déclenchement pendant un export,
  // qui ne doit donc ni effacer la progression ni le résultat en cours.
  const exportAction = useAsyncAction(async (): Promise<void> => {
    // Un nouvel export efface le résultat précédent : succès et erreur ne coexistent jamais.
    setOutcome(null)
    setProgress(null)
    try {
      const backup = await createBackup({ onProgress: setProgress })
      downloadBlob(backup.blob, backup.fileName)
      setOutcome({
        fileName: backup.fileName,
        size: backup.blob.size,
        manifest: backup.manifest,
        warnings: backup.warnings,
      })
    } finally {
      setProgress(null)
    }
  })

  const counts = summary.data
  const isEmpty =
    counts !== undefined && counts.workspaces + counts.cards + counts.relations + counts.images === 0
  const isExporting = exportAction.isPending
  const ratio = progressRatio(progress)

  return (
    <section aria-labelledby="backup-title" className="rounded-xl border border-line bg-surface p-5 sm:p-6">
      <h2 id="backup-title" className="font-display text-xl text-ink">
        Sauvegarde et restauration
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
        Vos données sont conservées uniquement dans ce navigateur. Exportez-les régulièrement dans un
        fichier ZIP pour en garder une copie : espaces, cartes, contenus, images, relations et favoris.
      </p>

      <h3 className="mt-6 text-sm font-medium text-ink">Contenu de la sauvegarde</h3>
      {summary.error ? (
        <p role="alert" className="mt-3 text-sm text-tone-rose">
          Impossible de lire le contenu de la base. {describeError(summary.error)}
        </p>
      ) : (
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {STATS.map(({ key, label }) => (
            <div key={key} className="rounded-lg border border-line bg-raised/50 px-4 py-3">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="mt-1 font-display text-2xl text-ink">
                {counts ? counts[key].toLocaleString('fr-FR') : <span aria-label="Chargement">…</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Button
          icon={<Download size={16} aria-hidden="true" />}
          disabled={isExporting || isEmpty}
          aria-busy={isExporting}
          onClick={() => void exportAction.run()}
        >
          {isExporting ? 'Préparation…' : 'Exporter mes données'}
        </Button>
        {isEmpty && <p className="text-sm text-muted">Aucune donnée à sauvegarder pour le moment.</p>}
      </div>

      {isExporting && (
        <div role="status" aria-live="polite" className="mt-5">
          <p className="text-sm text-muted">{describeProgress(progress)}</p>
          <div
            role="progressbar"
            aria-label="Progression de l’export"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={ratio === null ? undefined : Math.round(ratio * 100)}
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-raised"
          >
            <div
              className={`h-full rounded-full bg-gold transition-[width] duration-200 ${
                ratio === null ? 'w-1/3 animate-pulse' : ''
              }`}
              style={ratio === null ? undefined : { width: `${Math.round(ratio * 100)}%` }}
            />
          </div>
        </div>
      )}

      {exportAction.error && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-3 rounded-xl border border-tone-rose/40 bg-tone-rose/10 px-4 py-3 text-sm"
        >
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-tone-rose" aria-hidden="true" />
          <div>
            <p className="font-medium text-ink">La sauvegarde n’a pas pu être créée.</p>
            <p className="mt-1 text-muted">{exportAction.error}</p>
            <p className="mt-1 text-muted">Aucun fichier n’a été téléchargé. Vous pouvez réessayer.</p>
          </div>
        </div>
      )}

      {outcome && (
        <div className="mt-5 space-y-3">
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-tone-sage/40 bg-tone-sage/10 px-4 py-3 text-sm"
          >
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-tone-sage" aria-hidden="true" />
            <div>
              <p className="break-all font-medium text-ink">
                Sauvegarde téléchargée : {outcome.fileName} ({formatFileSize(outcome.size)})
              </p>
              <p className="mt-1 text-muted">
                {pluralize(outcome.manifest.counts.workspaces, 'espace')},{' '}
                {pluralize(outcome.manifest.counts.cards, 'carte')},{' '}
                {pluralize(outcome.manifest.counts.relations, 'relation')} et{' '}
                {pluralize(outcome.manifest.counts.images, 'image')}.
              </p>
              <p className="mt-1 text-muted">
                Conservez ce fichier en lieu sûr (disque externe ou stockage personnel) : c’est votre
                seule copie en dehors de ce navigateur. Il est enregistré dans votre dossier de
                téléchargements.
              </p>
            </div>
          </div>
          <BackupWarnings warnings={outcome.warnings} />
        </div>
      )}

      <div className="mt-8 border-t border-line pt-5">
        <h3 className="text-sm font-medium text-ink">Restaurer une sauvegarde</h3>
        <p className="mt-1 text-sm text-muted">
          La restauration à partir d’un fichier de sauvegarde sera disponible prochainement.
        </p>
      </div>
    </section>
  )
}
