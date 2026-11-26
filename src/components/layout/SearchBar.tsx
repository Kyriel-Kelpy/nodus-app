import { Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useShell } from '../../hooks/useShell'
import { COMING_SOON } from '../../utils/comingSoon'

interface SearchBarProps {
  className?: string
  autoFocus?: boolean
  /** Active le raccourci Ctrl/⌘ + K (une seule instance à la fois). */
  enableShortcut?: boolean
}

export function SearchBar({
  className = '',
  autoFocus = false,
  enableShortcut = false,
}: SearchBarProps) {
  const { notify } = useShell()
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!enableShortcut) return
    const handleKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [enableShortcut])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    notify(COMING_SOON.search)
  }

  return (
    <form role="search" onSubmit={handleSubmit} className={`relative ${className}`}>
      <Search
        size={16}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        autoFocus={autoFocus}
        aria-label="Recherche globale"
        placeholder="Rechercher une carte, un espace…"
        className="h-10 w-full rounded-lg border border-line bg-surface pl-9 pr-14 text-sm text-ink transition-colors placeholder:text-faint focus-visible:border-gold/60"
      />
      {enableShortcut && (
        <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-line px-1.5 py-0.5 text-[10px] text-faint lg:block">
          Ctrl K
        </kbd>
      )}
    </form>
  )
}