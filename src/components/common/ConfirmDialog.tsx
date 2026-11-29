import { useRef } from 'react'
import type { ReactNode } from 'react'
import { buttonClasses } from '../../utils/buttonClasses'
import { Button } from './Button'
import { Dialog } from './Dialog'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description?: string
  /** Détails complémentaires (ex. conséquences d'une suppression). */
  children?: ReactNode
  confirmLabel: string
  cancelLabel?: string
  pendingLabel?: string
  tone?: 'default' | 'danger'
  isPending?: boolean
  /** Bloque la confirmation sans afficher l'état « en cours » (case à cocher, données en chargement…). */
  confirmDisabled?: boolean
  error?: string | null
  onConfirm: () => void
  onCancel: () => void
}

/** Confirmation avant une action sensible. Le focus démarre sur « Annuler » par sécurité. */
export function ConfirmDialog({
  open,
  title,
  description,
  children,
  confirmLabel,
  cancelLabel = 'Annuler',
  pendingLabel = 'Traitement…',
  tone = 'default',
  isPending = false,
  confirmDisabled = false,
  error = null,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      description={description}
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
            {cancelLabel}
          </button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            disabled={isPending || confirmDisabled}
            onClick={onConfirm}
          >
            {isPending ? pendingLabel : confirmLabel}
          </Button>
        </>
      }
    >
      {(children || error) && (
        <div className="space-y-3 text-sm leading-relaxed text-muted">
          {children}
          {error && (
            <p role="alert" className="text-tone-rose">
              {error}
            </p>
          )}
        </div>
      )}
    </Dialog>
  )
}