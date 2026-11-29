import { AlertTriangle, ArrowLeft, Compass, Pencil, Star, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CardTypeBadge } from '../components/cards/CardTypeBadge'
import { DeleteCardDialog } from '../components/cards/DeleteCardDialog'
import { StoredImage } from '../components/common/StoredImage'
import { ExportActions } from '../components/common/ExportActions'
import { EmptyState } from '../components/common/EmptyState'
import { LoadingState } from '../components/common/LoadingState'
import { RichTextViewer } from '../components/editor/RichTextViewer'
import { RelatedCardsSection } from '../components/relations/RelatedCardsSection'
import { useAsyncAction } from '../hooks/useAsyncAction'
import { useCard } from '../hooks/useCards'
import { useWorkspace } from '../hooks/useWorkspaces'
import { markCardViewed, updateCard } from '../services/database'
import { ACCENT_SWATCH_CLASSES } from '../utils/accentColors'
import { buttonClasses } from '../utils/buttonClasses'
import { describeError } from '../utils/describeError'
import { formatDateTime } from '../utils/formatDate'

const DANGER_BUTTON_CLASSES =
  'inline-flex h-9 select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-tone-rose/40 px-3 text-sm font-medium text-tone-rose transition-colors hover:bg-tone-rose/10'

export default function CardPage() {
  const { cardId } = useParams<{ cardId: string }>()
  // La clé réinitialise l'état de la page quand on passe d'une carte à une autre.
  return <CardView key={cardId} cardId={cardId} />
}

function CardView({ cardId }: { cardId: string | undefined }) {
  const navigate = useNavigate()
  const card = useCard(cardId)
  const workspace = useWorkspace(card.data?.workspaceId)
  const parent = useCard(card.data?.parentId ?? undefined)

  const [deleteOpen, setDeleteOpen] = useState(false)
  const [isLeaving, setIsLeaving] = useState(false)
  const favorite = useAsyncAction((id: string, next: boolean) =>
    updateCard(id, { isFavorite: next }),
  )

  // Enregistre la consultation (alimente « Récemment consultées »).
  const viewedId = card.data?.id
  useEffect(() => {
    if (!viewedId) return
    void markCardViewed(viewedId).catch(() => undefined)
  }, [viewedId])

  // Après une suppression réussie, on ne montre pas « Carte introuvable » avant la redirection.
  if (isLeaving) return null

  if (card.isLoading || workspace.isLoading || parent.isLoading) {
    return <LoadingState label="Chargement de la carte…" />
  }

  const error = card.error ?? workspace.error ?? parent.error
  if (error) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Impossible de charger la carte"
        description={describeError(error)}
        action={
          <Link to="/espaces" className={buttonClasses('secondary', 'md')}>
            Retour aux espaces
          </Link>
        }
      />
    )
  }

  const record = card.data
  if (!record) {
    return (
      <EmptyState
        icon={Compass}
        title="Carte introuvable"
        description="Cette carte n’existe pas ou n’existe plus."
        action={
          <Link to="/espaces" className={buttonClasses('secondary', 'md')}>
            Retour aux espaces
          </Link>
        }
      />
    )
  }

  const workspaceName = workspace.data?.name

  return (
    <article>
      <Link
        to={`/espaces/${record.workspaceId}`}
        className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-gold"
      >
        <ArrowLeft size={14} aria-hidden="true" />
        {workspaceName ?? 'Retour'}
      </Link>

      {record.cover && (
        <StoredImage
          imageId={record.cover}
          alt=""
          className="mt-6 block aspect-[21/9] max-h-72 w-full rounded-xl border border-line object-cover"
        />
      )}

      <header className="mt-6">
        {record.color && (
          <span
            aria-hidden="true"
            className={`mb-5 block h-1 w-16 rounded-full ${ACCENT_SWATCH_CLASSES[record.color]}`}
          />
        )}
        <div className="flex flex-wrap items-center gap-3">
          <CardTypeBadge type={record.type} />
          {record.isFavorite && (
            <span className="inline-flex items-center gap-1.5 text-xs text-gold">
              <Star size={12} className="fill-gold" aria-hidden="true" />
              Favori
            </span>
          )}
        </div>
        <h1 className="mt-4 break-words font-display text-3xl text-ink sm:text-4xl">
          {record.title}
        </h1>
        {record.description && (
          <p className="mt-3 max-w-2xl break-words text-base leading-relaxed text-muted">
            {record.description}
          </p>
        )}

        <dl className="mt-6 grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-faint">Espace</dt>
            <dd className="mt-0.5 break-words text-ink">
              {workspaceName ? (
                <Link
                  to={`/espaces/${record.workspaceId}`}
                  className="transition-colors hover:text-gold"
                >
                  {workspaceName}
                </Link>
              ) : (
                <span className="text-muted">Espace introuvable</span>
              )}
            </dd>
          </div>
          {record.parentId !== null && (
            <div>
              <dt className="text-faint">Carte parente</dt>
              <dd className="mt-0.5 break-words text-ink">
                {parent.data ? (
                  <Link
                    to={`/cartes/${parent.data.id}`}
                    className="transition-colors hover:text-gold"
                  >
                    {parent.data.title}
                  </Link>
                ) : (
                  <span className="text-muted">Carte parente introuvable</span>
                )}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-faint">Créée le</dt>
            <dd className="mt-0.5 text-ink">{formatDateTime(record.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-faint">Modifiée le</dt>
            <dd className="mt-0.5 text-ink">{formatDateTime(record.updatedAt)}</dd>
          </div>
        </dl>
      </header>

      <div className="mt-8 flex flex-wrap items-center gap-3 border-y border-line py-4">
        <Link to={`/cartes/${record.id}/modifier`} className={buttonClasses('secondary', 'sm')}>
          <Pencil size={14} aria-hidden="true" />
          Modifier
        </Link>
        <ExportActions cardId={record.id} />
        <button
          type="button"
          aria-pressed={record.isFavorite}
          disabled={favorite.isPending}
          onClick={() => void favorite.run(record.id, !record.isFavorite)}
          className={buttonClasses('secondary', 'sm')}
        >
          <Star
            size={14}
            className={record.isFavorite ? 'fill-gold text-gold' : ''}
            aria-hidden="true"
          />
          {record.isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
        </button>
        <button type="button" onClick={() => setDeleteOpen(true)} className={DANGER_BUTTON_CLASSES}>
          <Trash2 size={14} aria-hidden="true" />
          Supprimer
        </button>
      </div>

      {favorite.error && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-tone-rose/40 bg-tone-rose/10 px-4 py-3 text-sm text-ink"
        >
          {favorite.error}
        </p>
      )}

      <section aria-label="Contenu de la carte" className="mt-8 rounded-xl border border-line bg-surface p-6 sm:p-8">
        <RichTextViewer content={record.content} />
      </section>

      <RelatedCardsSection card={record} />

      <DeleteCardDialog
        card={record}
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => {
          setIsLeaving(true)
          setDeleteOpen(false)
          navigate(`/espaces/${record.workspaceId}`, { replace: true })
        }}
      />
    </article>
  )
}