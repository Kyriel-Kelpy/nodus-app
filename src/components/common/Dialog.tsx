import { useEffect, useId, useRef } from 'react'
import type { ReactNode, RefObject } from 'react'

interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children?: ReactNode
  footer?: ReactNode
  /** Si faux, Échap et le clic sur le fond sont ignorés (ex. pendant un enregistrement). */
  dismissible?: boolean
  /** Élément qui reçoit le focus à l'ouverture (par défaut : le premier élément actif). */
  initialFocusRef?: RefObject<HTMLElement | null>
}

/**
 * Fenêtre modale basée sur l'élément natif <dialog> : piège du focus, touche Échap
 * et restitution du focus sont gérés par le navigateur. Le contenu n'est monté que
 * lorsque la fenêtre est ouverte, ce qui réinitialise ses formulaires à chaque ouverture.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  dismissible = true,
  initialFocusRef,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const pressStartedOnBackdrop = useRef(false)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const element = dialogRef.current
    if (!element) return
    if (open && !element.open) {
      element.showModal()
      initialFocusRef?.current?.focus()
    } else if (!open && element.open) {
      element.close()
    }
  }, [open, initialFocusRef])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault()
        if (dismissible) onClose()
      }}
      onPointerDown={(event) => {
        pressStartedOnBackdrop.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        // Un clic dont la cible est le <dialog> lui-même est un clic sur le fond.
        if (dismissible && pressStartedOnBackdrop.current && event.target === event.currentTarget) {
          onClose()
        }
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl shadow-black/40 backdrop:bg-black/60"
    >
      {open && (
        <div className="flex max-h-[85dvh] flex-col">
          <div className="px-6 pt-6">
            <h2 id={titleId} className="font-display text-xl text-ink">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="mt-2 text-sm leading-relaxed text-muted">
                {description}
              </p>
            )}
          </div>
          {children && <div className="overflow-y-auto px-6 py-5">{children}</div>}
          {footer && (
            <div className="flex flex-wrap justify-end gap-3 border-t border-line px-6 py-4">
              {footer}
            </div>
          )}
        </div>
      )}
    </dialog>
  )
}