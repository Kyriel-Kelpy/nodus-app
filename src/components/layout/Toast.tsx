import { Info, X } from 'lucide-react'

interface ToastProps {
  message: string | null
  onDismiss: () => void
}

export function Toast({ message, onDismiss }: ToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4"
    >
      {message && (
        <div className="pointer-events-auto flex max-w-md items-center gap-3 rounded-xl border border-line bg-overlay nodus-toast-enter py-3 pl-4 pr-2 text-sm text-ink shadow-lg shadow-black/30">
          <Info size={16} className="shrink-0 text-gold" aria-hidden="true" />
          <span>{message}</span>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Fermer la notification"
            className="grid size-7 shrink-0 place-items-center rounded-md text-muted hover:bg-raised hover:text-ink"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}