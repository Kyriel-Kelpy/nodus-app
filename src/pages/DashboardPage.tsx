import { ArrowRight, Clock, FolderPlus, Layers, Plus, Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '../components/common/Button'
import { CardListItem } from '../components/common/CardListItem'
import { ConstellationMotif } from '../components/common/ConstellationMotif'
import { EmptyState } from '../components/common/EmptyState'
import { SectionHeader } from '../components/common/SectionHeader'
import { WorkspaceTile } from '../components/common/WorkspaceTile'
import { useShell } from '../hooks/useShell'
import { COMING_SOON } from '../utils/comingSoon'
import { getGreeting } from '../utils/getGreeting'

export default function DashboardPage() {
  const { workspaces, recentCards, favoriteCards, demoEnabled, notify } = useShell()

  const hasCards = recentCards.length > 0 || favoriteCards.length > 0
  const createCard = () => notify(COMING_SOON.card)
  const createWorkspace = () => notify(COMING_SOON.workspace)

  return (
    <div className="space-y-14">
      {/* Accueil */}
      <section
        aria-label="Bienvenue"
        className="relative overflow-hidden rounded-2xl border border-line bg-surface px-6 py-10 sm:px-10 sm:py-14"
      >
        <ConstellationMotif className="pointer-events-none absolute -right-6 top-1/2 hidden h-64 -translate-y-1/2 text-gold opacity-40 md:block" />
        <div className="relative max-w-xl">
          <p className="text-xs uppercase tracking-[0.3em] text-gold">Everything is connected</p>
          <h1 className="mt-4 font-display text-4xl leading-tight text-ink sm:text-5xl">
            {getGreeting()}.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-muted">
            {hasCards
              ? 'Voici où vous en étiez. Chaque carte peut se relier à une autre : laissez le réseau grandir.'
              : 'Commencez par poser une première carte. Le reste de votre univers viendra s’y accrocher.'}
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button onClick={createCard} icon={<Plus size={18} aria-hidden="true" />}>
              {hasCards ? 'Nouvelle carte' : 'Créer une première carte'}
            </Button>
            <Button
              variant="secondary"
              onClick={createWorkspace}
              icon={<FolderPlus size={18} aria-hidden="true" />}
            >
              Créer un espace
            </Button>
          </div>

          {demoEnabled && (
            <p className="mt-6 text-xs text-faint">
              Données de démonstration affichées — à désactiver depuis le menu profil.
            </p>
          )}
        </div>
      </section>

      {/* Espaces de travail */}
      <section aria-label="Espaces de travail">
        <SectionHeader
          title="Espaces de travail"
          description="Chaque espace réunit les cartes d’un même univers."
          action={
            workspaces.length > 0 && (
              <Link
                to="/espaces"
                className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-gold"
              >
                Voir tout
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            )
          }
        />

        {workspaces.length === 0 ? (
          <EmptyState
            icon={Layers}
            title="Aucun espace pour le moment"
            description="Un espace regroupe des cartes autour d’un projet, d’un sujet ou d’un univers. Créez le premier pour commencer à organiser vos idées."
            action={
              <Button
                variant="secondary"
                onClick={createWorkspace}
                icon={<FolderPlus size={16} aria-hidden="true" />}
              >
                Créer un espace
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {workspaces.map((workspace) => (
              <WorkspaceTile
                key={workspace.id}
                workspace={workspace}
                onOpen={() => notify(COMING_SOON.openWorkspace)}
              />
            ))}
            <button
              type="button"
              onClick={createWorkspace}
              className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line text-sm text-muted transition-colors hover:border-gold/60 hover:text-gold"
            >
              <Plus size={20} aria-hidden="true" />
              Nouvel espace
            </button>
          </div>
        )}
      </section>

      {/* Récents + favoris */}
      <div className="grid gap-12 xl:grid-cols-2">
        <section aria-label="Cartes récemment consultées">
          <SectionHeader
            title="Récemment consultées"
            description="Reprenez là où vous vous étiez arrêté."
          />
          {recentCards.length === 0 ? (
            <EmptyState
              compact
              icon={Clock}
              title="Rien de consulté pour l’instant"
              description="Les cartes que vous ouvrirez apparaîtront ici."
            />
          ) : (
            <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {recentCards.slice(0, 5).map((card) => (
                <CardListItem
                  key={card.id}
                  card={card}
                  onOpen={() => notify(COMING_SOON.openCard)}
                />
              ))}
            </div>
          )}
        </section>

        <section aria-label="Favoris">
          <SectionHeader
            title="Favoris"
            description="Les cartes que vous voulez garder sous la main."
            action={
              favoriteCards.length > 0 && (
                <Link
                  to="/favoris"
                  className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-gold"
                >
                  Voir tout
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              )
            }
          />
          {favoriteCards.length === 0 ? (
            <EmptyState
              compact
              icon={Star}
              title="Aucun favori"
              description="Marquez une carte d’une étoile pour la retrouver ici."
            />
          ) : (
            <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {favoriteCards.slice(0, 5).map((card) => (
                <CardListItem
                  key={card.id}
                  card={card}
                  onOpen={() => notify(COMING_SOON.openCard)}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}