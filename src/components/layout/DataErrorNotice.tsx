import { AlertTriangle } from 'lucide-react'

interface DataErrorNoticeProps {
  message: string
}

export function DataErrorNotice({ message }: DataErrorNoticeProps) {
  return (
    <div
      role="alert"
      className="mb-8 flex items-start gap-3 rounded-xl border border-tone-rose/40 bg-tone-rose/10 px-4 py-3 text-sm"
    >
      <AlertTriangle size={18} className="mt-0.5 shrink-0 text-tone-rose" aria-hidden="true" />
      <div>
        <p className="text-ink">
          La base de données locale est inaccessible : vos données ne peuvent ni être lues ni
          enregistrées.
        </p>
        <p className="mt-1 text-muted">
          Vérifiez que le navigateur autorise IndexedDB (la navigation privée peut le bloquer).
        </p>
        <p className="mt-1 text-xs text-faint">{message}</p>
      </div>
    </div>
  )
}