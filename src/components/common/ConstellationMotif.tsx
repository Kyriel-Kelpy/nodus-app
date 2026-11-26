interface ConstellationMotifProps {
  className?: string
}

export function ConstellationMotif({ className = '' }: ConstellationMotifProps) {
  return (
    <svg viewBox="0 0 420 260" fill="none" className={className} aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1" opacity="0.55">
        <path d="M40 200 L125 95 L215 155 L300 55 L370 175 L215 155" />
        <path d="M125 95 L215 40 L300 55" />
        <path d="M40 200 L140 235 L215 155" />
        <path d="M370 175 L330 240" />
      </g>
      <g fill="currentColor">
        <circle cx="40" cy="200" r="4" />
        <circle cx="125" cy="95" r="5" />
        <circle cx="215" cy="155" r="6" />
        <circle cx="300" cy="55" r="4" />
        <circle cx="370" cy="175" r="5" />
        <circle cx="215" cy="40" r="3" />
        <circle cx="140" cy="235" r="3" />
        <circle cx="330" cy="240" r="3" />
      </g>
      <circle cx="215" cy="155" r="14" stroke="currentColor" strokeWidth="1" opacity="0.4" />
    </svg>
  )
}