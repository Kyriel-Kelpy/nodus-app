import { Star } from 'lucide-react'
import { CardListItem } from '../components/common/CardListItem'
import { EmptyState } from '../components/common/EmptyState'
import { PageHeader } from '../components/common/PageHeader'
import { useShell } from '../hooks/useShell'
import { COMING_SOON } from '../utils/comingSoon'

export default function FavoritesPage() {
  const { favoriteCards, notify } = useShell()

  return (
    <>
      <PageHeader title="Favoris" description="Les cartes que vous avez épinglées." />

      {favoriteCards.length === 0 ? (
        <EmptyState
          icon={Star}
          title="Aucun favori"
          description="Marquez une carte d’une étoile pour la retrouver ici, quel que soit son espace."
        />
      ) : (
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {favoriteCards.map((card) => (
            <CardListItem key={card.id} card={card} onOpen={() => notify(COMING_SOON.openCard)} />
          ))}
        </div>
      )}
    </>
  )
}