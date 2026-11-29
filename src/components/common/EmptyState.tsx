import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description: string
  action?: ReactNode
  compact?: boolean
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center rounded-xl border border-dashed border-line text-center ${
        compact ? 'px-6 py-8' : 'px-6 py-14'
      }`}
    >
      <span className="grid size-12 place-items-center nodus-motion-card rounded-full border border-line bg-surface text-gold">
        <Icon size={20} aria-hidden="true" />
      </span>
      <h3 className="mt-5 font-display text-lg text-ink">{title}</h3>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}