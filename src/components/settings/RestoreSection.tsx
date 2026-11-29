import { AlertTriangle, CheckCircle2, FileArchive, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { useBackupSummary } from '../../hooks/useBackupSummary'
import { RestoreError, applyRestore, prepareRestore } from '../../services/backup'
import type {
  BackupCounts,
  PreparedRestore,
  RestoreErrorCode,
  RestoreIssue,
  RestoreProgress,
  RestoreReport,
} from '../../services/backup'
import { describeError } from '../../utils/describeError'
import { formatDateTime } from '../../utils/formatDate'
import { formatFileSize } from '../../utils/formatFileSize'
import { Button } from '../common/Button'
import { BackupWarnings } from './BackupWarnings'
import { COUNT_STATS, describeCounts } from './backupCounts'
import { RestoreConfirmDialog } from './RestoreConfirmDialog'
import { RestoreWarnings } from './RestoreWarnings'

/** Échec lisible d'une analyse ou d'une restauration. */
interface Failure {
  message: string
  code: RestoreErrorCode | null
  issues: RestoreIssue[]
  issueCount: number
}

type Phase =
  | { kind: 'empty' }
  /** Fichier choisi, pas encore analysé. */
  | { kind: 'picked'; file: File }
  | { kind: 'rejected'; file: File; failure: Failure }
  /** Archive analysée et valide : rien n'a été modifié. */
  | { kind: 'ready'; file: File; prepared: PreparedRestore }
  | { kind: 'done'; fileName: string; report: RestoreReport }

const ACCEPT = '.zip,application/zip,application/x-zip-compressed'

function toFailure(error: unknown): Failure {
  if (error instanceof RestoreError) {
    return { message: error.message, code: error.code, issues: error.issues, issueCount: error.issueCount }
  }
  return { message: describeError(error), code: null, issues: [], issueCount: 0 }
}

/**
 * Une archive refusée uniquement parce que des images référencées y manquent peut être analysée
 * en tolérant ces images. Les autres refus d'« archive incomplète » (fichier image absent,
 * comptes incohérents…) ne s'y prêtent pas.
 */
function canTolerateMissingImages(failure: Failure): boolean {
  return (
    failure.code === 'INCOMPLETE_ARCHIVE' &&
    failure.issues.length > 0 &&
    failure.issues.every((issue) => issue.cardId !== undefined && issue.imageId !== undefined)
  )
}

function describeProgress(progress: RestoreProgress | null): string {
  if (!progress || progress.step === 'archive') return 'Lecture de l’archive…'
  if (progress.step === 'validation') return 'Vérification des données…'
  if (progress.step === 'images') {
    return progress.total === 0
      ? 'Vérification des images…'
      : `Vérification des images (${Math.min(progress.done + 1, progress.total)} sur ${progress.total})…`
  }
  return 'Restauration en cours…'
}

function progressRatio(progress: RestoreProgress | null): number | null {
  if (progress?.step !== 'images' || progress.total === 0) return null
  return progress.done / progress.total
}

function CountsGrid({ counts }: { counts: BackupCounts }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {COUNT_STATS.map(({ key, label }) => (
        <div key={key} className="rounded-lg border border-line bg-raised/50 px-4 py-3">
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="mt-1 font-display text-2xl text-ink">{counts[key].toLocaleString('fr-FR')}</dd>
        </div>
      ))}
    </dl>
  )
}

function FailureDetails({ failure }: { failure: Failure }) {
  if (failure.issues.length <= 1) return null
  const hidden = failure.issueCount - failure.issues.length
  return (
    <details className="mt-3">
      <summary className="cursor-pointer text-gold hover:text-gold-strong">
        Consulter le détail ({failure.issueCount} problèmes)
      </summary>
      <ul className="mt-3 space-y-2">
        {failure.issues.map((issue, index) => (
          <li key={index} className="break-words text-muted">
            {issue.message}
          </li>
        ))}
        {hidden > 0 && <li className="text-muted">… et {hidden} autres problèmes.</li>}
      </ul>
    </details>
  )
}

/**
 * Restauration d'une sauvegarde : choix du fichier, analyse sans modification, confirmation explicite
 * du remplacement, puis restauration transactionnelle. `applyRestore` n'est appelé qu'après la
 * confirmation ; `restoreBackup` n'est volontairement pas utilisé (il contournerait cette étape).
 */
export function RestoreSection() {
  const summary = useBackupSummary()
  const [phase, setPhase] = useState<Phase>({ kind: 'empty' })
  const [selectionError, setSelectionError] = useState<string | null>(null)
  const [applyFailure, setApplyFailure] = useState<Failure | null>(null)
  const [progress, setProgress] = useState<RestoreProgress | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [acknowledged, setAcknowledged] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const resultRef = useRef<HTMLDivElement>(null)

  // Le résultat remplace le bouton qui venait d'être activé : on y amène le focus et la lecture vocale.
  useEffect(() => {
    if (phase.kind === 'ready' || phase.kind === 'rejected' || phase.kind === 'done') {
      resultRef.current?.focus()
    }
  }, [phase.kind])

  // Tout se passe dans l'action : `useAsyncAction` ignore un second déclenchement en cours.
  const analyze = useAsyncAction(async (file: File, allowMissingImages: boolean): Promise<void> => {
    setProgress(null)
    setApplyFailure(null)
    try {
      const prepared = await prepareRestore(file, { allowMissingImages, onProgress: setProgress })
      setPhase({ kind: 'ready', file, prepared })
    } catch (error) {
      setPhase({ kind: 'rejected', file, failure: toFailure(error) })
    } finally {
      setProgress(null)
    }
  })

  const apply = useAsyncAction(async (prepared: PreparedRestore, fileName: string): Promise<void> => {
    setApplyFailure(null)
    setProgress(null)
    try {
      const report = await applyRestore(prepared, { onProgress: setProgress })
      // Le succès n'est affiché qu'ici : si la transaction échoue, on passe par le `catch`.
      setConfirmOpen(false)
      setAcknowledged(false)
      setPhase({ kind: 'done', fileName, report })
    } catch (error) {
      setConfirmOpen(false)
      setAcknowledged(false)
      setApplyFailure(toFailure(error))
    } finally {
      setProgress(null)
    }
  })

  const isAnalyzing = analyze.isPending
  const isRestoring = apply.isPending
  const isBusy = isAnalyzing || isRestoring

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    // Permet de choisir à nouveau le même fichier (par exemple après l'avoir remplacé).
    input.value = ''
    if (!file) return

    setSelectionError(null)
    if (file.size === 0) {
      setSelectionError(`Le fichier « ${file.name} » est vide.`)
      return
    }
    try {
      await file.slice(0, 4).arrayBuffer()
    } catch {
      setSelectionError(
        `Le fichier « ${file.name} » n’a pas pu être lu. Vérifiez qu’il existe toujours et que vous avez le droit de l’ouvrir.`,
      )
      return
    }
    setApplyFailure(null)
    setConfirmOpen(false)
    setPhase({ kind: 'picked', file })
  }

  function openConfirmation() {
    setAcknowledged(false)
    setConfirmOpen(true)
  }

  function cancelConfirmation() {
    setConfirmOpen(false)
    setAcknowledged(false)
  }

  function reset() {
    setPhase({ kind: 'empty' })
    setSelectionError(null)
    setApplyFailure(null)
  }

  const file = phase.kind === 'done' || phase.kind === 'empty' ? null : phase.file
  const prepared = phase.kind === 'ready' ? phase.prepared : null

  return (
    <div className="mt-8 border-t border-line pt-5">
      <h3 className="text-sm font-medium text-ink">Restaurer une sauvegarde</h3>
      <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
        Choisissez un fichier ZIP créé par NODUS. Il est d’abord analysé sans rien modifier ; vous
        confirmez ensuite. La restauration remplace toutes les données de ce navigateur par celles de
        la sauvegarde.
      </p>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(event) => void handleFileChange(event)}
      />

      {phase.kind !== 'done' && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {file ? (
            <div className="flex min-w-0 max-w-full items-center gap-3 rounded-lg border border-line bg-raised/50 px-4 py-2.5 text-sm">
              <FileArchive size={18} className="shrink-0 text-gold" aria-hidden="true" />
              <p className="min-w-0 break-all text-ink">
                <span className="sr-only">Fichier choisi : </span>
                {file.name}
                <span className="ml-2 whitespace-nowrap text-muted">({formatFileSize(file.size)})</span>
              </p>
            </div>
          ) : null}
          {phase.kind === 'picked' && (
            <Button disabled={isBusy} aria-busy={isAnalyzing} onClick={() => void analyze.run(phase.file, false)}>
              {isAnalyzing ? 'Analyse…' : 'Analyser la sauvegarde'}
            </Button>
          )}
          <Button
            variant={file ? 'ghost' : 'secondary'}
            icon={file ? undefined : <Upload size={16} aria-hidden="true" />}
            disabled={isBusy}
            onClick={() => inputRef.current?.click()}
          >
            {file ? 'Changer de fichier' : 'Choisir une sauvegarde (.zip)'}
          </Button>
        </div>
      )}

      {selectionError && (
        <p role="alert" className="mt-3 text-sm text-tone-rose">
          {selectionError}
        </p>
      )}

      {isAnalyzing && (
        <div role="status" aria-live="polite" className="mt-5">
          <p className="text-sm text-muted">{describeProgress(progress)}</p>
          <ProgressBar ratio={progressRatio(progress)} label="Progression de l’analyse" />
        </div>
      )}

      {phase.kind === 'rejected' && !isAnalyzing && (
        <div ref={resultRef} tabIndex={-1} className="mt-5 outline-none">
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-tone-rose/40 bg-tone-rose/10 px-4 py-3 text-sm"
          >
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-tone-rose" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-medium text-ink">Cette sauvegarde ne peut pas être restaurée.</p>
              <p className="mt-1 break-words text-muted">{phase.failure.message}</p>
              <p className="mt-1 text-muted">
                Aucune donnée n’a été modifiée. Choisissez un autre fichier.
              </p>
              <FailureDetails failure={phase.failure} />
              {canTolerateMissingImages(phase.failure) && (
                <div className="mt-4 border-t border-tone-rose/30 pt-3">
                  <p className="text-muted">
                    Seules des images manquent dans cette sauvegarde. Vous pouvez relancer l’analyse en
                    acceptant ces images manquantes : les cartes concernées s’afficheront avec un
                    espace réservé « Image introuvable ».
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-3"
                    disabled={isBusy}
                    onClick={() => void analyze.run(phase.file, true)}
                  >
                    Accepter les images manquantes
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {phase.kind === 'ready' && prepared && !isAnalyzing && (
        <div ref={resultRef} tabIndex={-1} className="mt-5 space-y-4 outline-none">
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-tone-sage/40 bg-tone-sage/10 px-4 py-3 text-sm"
          >
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-tone-sage" aria-hidden="true" />
            <div>
              <p className="font-medium text-ink">Sauvegarde valide, prête à être restaurée.</p>
              <p className="mt-1 text-muted">
                Aucune donnée n’a été modifiée pour le moment.
              </p>
            </div>
          </div>

          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted">Sauvegarde créée le</dt>
              <dd className="mt-0.5 text-ink">{formatDateTime(prepared.manifest.createdAt) || 'Date inconnue'}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Version de NODUS</dt>
              <dd className="mt-0.5 text-ink">
                {prepared.manifest.appVersion ?? 'Inconnue'}{' '}
                <span className="text-muted">(format {prepared.manifest.formatVersion})</span>
              </dd>
            </div>
          </dl>

          <CountsGrid counts={prepared.counts} />

          <RestoreWarnings warnings={prepared.warnings} />
          <BackupWarnings warnings={prepared.archiveWarnings} />

          <div className="rounded-xl border border-tone-rose/40 bg-tone-rose/10 px-4 py-3 text-sm">
            <p className="flex items-start gap-3 text-ink">
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-tone-rose" aria-hidden="true" />
              <span>
                <span className="font-medium">Mode remplacement.</span>{' '}
                <span className="text-muted">
                  Toutes les données actuelles (espaces, cartes, relations, images) seront
                  supprimées et remplacées par celles de cette sauvegarde. Si l’opération échoue,
                  vos données actuelles restent intactes.
                </span>
              </span>
            </p>
          </div>

          {applyFailure && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-tone-rose/40 bg-tone-rose/10 px-4 py-3 text-sm"
            >
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-tone-rose" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-medium text-ink">La restauration a échoué.</p>
                <p className="mt-1 break-words text-muted">{applyFailure.message}</p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="danger" disabled={isBusy} onClick={openConfirmation}>
              {applyFailure ? 'Réessayer la restauration…' : 'Restaurer cette sauvegarde…'}
            </Button>
          </div>
        </div>
      )}

      {phase.kind === 'done' && (
        <div ref={resultRef} tabIndex={-1} className="mt-5 space-y-4 outline-none">
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-tone-sage/40 bg-tone-sage/10 px-4 py-3 text-sm"
          >
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-tone-sage" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-medium text-ink">Restauration terminée.</p>
              <p className="mt-1 break-all text-muted">Sauvegarde restaurée : {phase.fileName}</p>
              <p className="mt-1 text-muted">
                Restauré : {describeCounts(phase.report.restored)}. Données remplacées :{' '}
                {describeCounts(phase.report.replaced)}.
              </p>
            </div>
          </div>
          <RestoreWarnings warnings={phase.report.warnings} />
          <BackupWarnings warnings={phase.report.archiveWarnings} />
          <Button variant="secondary" onClick={reset}>
            Terminer
          </Button>
        </div>
      )}

      <RestoreConfirmDialog
        open={confirmOpen}
        prepared={prepared}
        current={summary.data}
        acknowledged={acknowledged}
        isPending={isRestoring}
        onAcknowledgedChange={setAcknowledged}
        onConfirm={() => {
          if (phase.kind === 'ready' && acknowledged) void apply.run(phase.prepared, phase.file.name)
        }}
        onCancel={cancelConfirmation}
      />
    </div>
  )
}

function ProgressBar({ ratio, label }: { ratio: number | null; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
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
  )
}
