interface NodusMarkProps {
  className?: string
}

export function NodusMark({ className = '' }: NodusMarkProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M8 24V8L24 24V8"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="24" r="2.75" fill="currentColor" />
      <circle cx="8" cy="8" r="2.75" fill="currentColor" />
      <circle cx="24" cy="24" r="2.75" fill="currentColor" />
      <circle cx="24" cy="8" r="2.75" fill="currentColor" />
    </svg>
  )
}

interface LogoProps {
  /** Masque le mot « NODUS » (sidebar réduite sur ordinateur). */
  compact?: boolean
}

export function Logo({ compact = false }: LogoProps) {
  return (
    <span className="flex items-center gap-3">
      <NodusMark className="size-7 shrink-0 text-gold" />
      <span
        className={`font-display text-lg tracking-[0.28em] text-ink ${compact ? 'lg:sr-only' : ''}`}
      >
        NODUS
      </span>
    </span>
  )
}