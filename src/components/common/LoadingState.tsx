interface LoadingStateProps {
  label?: string
}

export function LoadingState({ label = 'Chargement…' }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-3 py-20 text-sm text-muted"
    >
      <span
        aria-hidden="true"
        className="size-4 animate-spin rounded-full border-2 border-line border-t-gold"
      />
      {label}
    </div>
  )
}