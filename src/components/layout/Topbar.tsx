import { Menu, Search } from 'lucide-react'
import { useState } from 'react'
import { IconButton } from '../common/IconButton'
import { Breadcrumbs } from './Breadcrumbs'
import { CreateMenu } from './CreateMenu'
import { ProfileMenu } from './ProfileMenu'
import { SearchBar } from './SearchBar'

interface TopbarProps {
  onOpenMenu: () => void
  menuOpen: boolean
}

export function Topbar({ onOpenMenu, menuOpen }: TopbarProps) {
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)

  return (
    <header className="relative z-20 shrink-0 border-b border-line bg-canvas">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-10">
        <IconButton
          label="Ouvrir le menu"
          aria-controls="sidebar"
          aria-expanded={menuOpen}
          onClick={onOpenMenu}
          className="lg:hidden"
        >
          <Menu size={20} aria-hidden="true" />
        </IconButton>

        <Breadcrumbs className="min-w-0 flex-1" />

        <SearchBar enableShortcut className="hidden w-72 md:block lg:w-96" />
        <IconButton
          label="Rechercher"
          aria-expanded={mobileSearchOpen}
          onClick={() => setMobileSearchOpen((value) => !value)}
          className="md:hidden"
        >
          <Search size={18} aria-hidden="true" />
        </IconButton>

        <CreateMenu />
        <ProfileMenu />
      </div>

      {mobileSearchOpen && (
        <div className="border-t border-line px-4 py-3 md:hidden">
          <SearchBar autoFocus />
        </div>
      )}
    </header>
  )
}