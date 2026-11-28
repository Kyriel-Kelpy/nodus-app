import { AlertTriangle, Compass, Layers } from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { CardForm } from '../components/cards/CardForm'
import type { CardFormValues } from '../components/cards/CardForm'
import { Button } from '../components/common/Button'
import { EmptyState } from '../components/common/EmptyState'
import { LoadingState } from '../components/common/LoadingState'
import { PageHeader } from '../components/common/PageHeader'
import { useCard } from '../hooks/useCards'
import { useShell } from '../hooks/useShell'
import { useWorkspace, useWorkspaces } from '../hooks/useWorkspaces'
import { createCard, updateCard } from '../services/database'
import { buttonClasses } from '../utils/buttonClasses'
import { describeError } from '../utils/describeError'

const EMPTY_VALUES: CardFormValues = {
  title: '',
  type: 'note',
  color: null,
  description: '',
  content: null,
  cover: null,
}

interface CardFormPageProps {
  mode: 'create' | 'edit'
}

/** Page unique pour `/cartes/nouvelle` (création) et `/cartes/:cardId/modifier` (modification). */
export default function CardFormPage({ mode }: CardFormPageProps) {
  const { cardId } = useParams<{ cardId: string }>()
  return mode === 'create' ? <CreateCardView /> : <EditCardView key={cardId} cardId={cardId} />
}

function CreateCardView() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const workspaces = useWorkspaces()
  const { openCreateWorkspace } = useShell()

  if (workspaces.isLoading) return <LoadingState />

  if (workspaces.error) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Impossible de charger les espaces"
        description={describeError(workspaces.error)}
      />
    )
  }

  const list = workspaces.data ?? []
  const firstWorkspace = list[0]

  if (!firstWorkspace) {
    return (
      <>
        <PageHeader title="Nouvelle carte" />
        <EmptyState
          icon={Layers}
          title="Créez d’abord un espace"
          description="Une carte appartient toujours à un espace de travail."
          action={<Button onClick={openCreateWorkspace}>Créer un espace</Button>}
        />
      </>
    )
  }

  const requestedId = searchParams.get('espace')
  const initialWorkspaceId = list.find((item) => item.id === requestedId)?.id ?? firstWorkspace.id

  return (
    <>
      <PageHeader title="Nouvelle carte" description="Rattachée à l’espace de votre choix." />
      <CardForm
        mode="create"
        initialValues={EMPTY_VALUES}
        workspaceOptions={list.map((item) => ({ id: item.id, name: item.name }))}
        initialWorkspaceId={initialWorkspaceId}
        cancelTo={`/espaces/${initialWorkspaceId}`}
        onSubmit={(values, workspaceId) => createCard({ workspaceId, ...values })}
        onSaved={(card) => navigate(`/cartes/${card.id}`, { replace: true })}
      />
    </>
  )
}

function EditCardView({ cardId }: { cardId: string | undefined }) {
  const navigate = useNavigate()
  const card = useCard(cardId)
  const workspace = useWorkspace(card.data?.workspaceId)
  const parent = useCard(card.data?.parentId ?? undefined)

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
        description="Cette carte n’existe pas ou n’existe plus : elle ne peut pas être modifiée."
        action={
          <Link to="/espaces" className={buttonClasses('secondary', 'md')}>
            Retour aux espaces
          </Link>
        }
      />
    )
  }

  return (
    <>
      <PageHeader title="Modifier la carte" description={record.title} />
      <CardForm
        mode="edit"
        initialValues={{
          title: record.title,
          type: record.type,
          color: record.color,
          description: record.description,
          content: record.content,
          cover: record.cover,
        }}
        readOnlyContext={{
          workspaceName: workspace.data?.name ?? 'Espace introuvable',
          parentTitle:
            record.parentId === null ? null : (parent.data?.title ?? 'Carte parente introuvable'),
        }}
        cancelTo={`/cartes/${record.id}`}
        onSubmit={(values) => updateCard(record.id, values)}
        onSaved={() => navigate(`/cartes/${record.id}`, { replace: true })}
      />
    </>
  )
}