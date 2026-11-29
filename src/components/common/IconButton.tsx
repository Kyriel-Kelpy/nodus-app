import type { ButtonHTMLAttributes, ReactNode } from 'react'

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Nom accessible, également utilisé comme infobulle. */
  label: string
  size?: 'sm' | 'md'
  children: ReactNode
}

export function IconButton({
  label,
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...rest
}: IconButtonProps) {
  const dimension = size === 'sm' ? 'size-7' : 'size-9'
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`nodus-motion-button grid ${dimension} shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-raised hover:text-ink ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}