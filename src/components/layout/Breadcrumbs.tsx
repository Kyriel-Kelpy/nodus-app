import { ChevronRight } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { buildBreadcrumbs } from '../../utils/breadcrumbs'

export function Breadcrumbs({ className = '' }: { className?: string }) {
  const { pathname } = useLocation()
  const items = buildBreadcrumbs(pathname)

  return (
    <nav aria-label="Fil d’Ariane" className={className}>
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        {items.map((item, index) => {
          const isLast = index === items.length - 1
          return (
            <li
              key={`${item.label}-${index}`}
              className={`items-center gap-1.5 ${isLast ? 'flex min-w-0' : 'hidden sm:flex'}`}
            >
              {item.to ? (
                <Link to={item.to} className="text-muted transition-colors hover:text-ink">
                  {item.label}
                </Link>
              ) : (
                <span aria-current="page" className="truncate text-ink">
                  {item.label}
                </span>
              )}
              {!isLast && <ChevronRight size={14} className="text-faint" aria-hidden="true" />}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}