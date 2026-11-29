import { useRef } from 'react'
import type { BackupCounts, PreparedRestore } from '../../services/backup'
import { buttonClasses } from '../../utils/buttonClasses'
import { Button } from '../common/Button'
import { Dialog } from '../common/Dialog'
import { describeCounts } from './backupCounts'

interface RestoreConfirmDialogProps {
  open: boolean
  /** Sauvegarde analysée à restaurer. Null tant qu'aucune n'est prête. */
  prepared: PreparedRestore | null
  /** Données actuellement présentes, qui seront remplacées. */
  current: BackupCounts | undefined
  acknowledged: boolean
  isPending: boolean
  onAcknowledgedChange: (acknowledged: boolean) => void
  onConfirm: () => void
  onCancel: () => void
}

/**
 * Confirmation explicite du remplacement. Le bouton de confirmation reste inactif tant que la case
 * n'est pas cochée ; le focus démarre sur « Annuler » ; la fenêtre ne se ferme pas pendant l'opération.
 */
export function RestoreConfirmDialog({
  open,
  prepared,
  current,
  acknowledged,
  isPending,
  onAcknowledgedChange,
  onConfirm,
  onCancel,
}: RestoreConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  const isCurrentEmpty =
    current !== undefined && current.workspaces + current.cards + current.relations + current.images === 0

  return (
    <Dialog
      open={open && prepared !== null}
      onClose={onCancel}
      title="Remplacer toutes vos données ?"
      description="Cette action est définitive : elle ne fusionne pas la sauvegarde avec vos données, elle les remplace."
      dismissible={!isPending}
      initialFocusRef={cancelRef}
      footer={
        <>
          <button
            ref={cancelRef}
            type="button"
            disabled={isPending}
            onClick={onCancel}
            className={buttonClasses('secondary', 'md')}
          >
            Annuler
          </button>
          <Button
            variant="danger"
            disabled={isPending || !acknowledged}
            aria-busy={isPending}
            onClick={onConfirm}
          >
            {isPending ? 'Restauration…' : 'Remplacer mes données'}
          </Button>
        </>
      }
    >
      {prepared && (
        <div className="space-y-4 text-sm leading-relaxed text-muted">
          <dl className="space-y-3">
            <div>
              <dt className="font-medium text-tone-rose">Sera supprimé</dt>
              <dd className="mt-0.5">
                {current === undefined
                  ? 'Vos données actuelles : espaces, cartes, relations et images.'
                  : isCurrentEmpty
                    ? 'Rien : aucune donnée n’est présente actuellement.'
                    : `Vos données actuelles : ${describeCounts(current)}.`}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-tone-sage">Sera restauré</dt>
              <dd className="mt-0.5">{describeCounts(prepared.counts)}.</dd>
            </div>
          </dl>
          <p>
            Conseil : si vous n’avez pas de copie récente de vos données actuelles, annulez et
            utilisez d’abord « Exporter mes données ».
          </p>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-raised/50 p-3 text-ink">
            <input
              type="checkbox"
              checked={acknowledged}
              disabled={isPending}
              onChange={(event) => onAcknowledgedChange(event.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-gold"
            />
            <span>Je comprends que mes données actuelles seront définitivement remplacées.</span>
          </label>
          {isPending && (
            <p role="status" aria-live="polite">
              Restauration en cours… Ne fermez pas cette page.
            </p>
          )}
        </div>
      )}
    </Dialog>
  )
}
