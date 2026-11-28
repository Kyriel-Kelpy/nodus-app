import { AlertTriangle, Link2, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { useRelatedCards } from '../../hooks/useRelations'
import { useWorkspaces } from '../../hooks/useWorkspaces'
import { deleteRelation } from '../../services/database'
import type { RelatedCard } from '../../services/database'
import type { CardRecord } from '../../types/models'
import { describeError } from '../../utils/describeError'
import { ConfirmDialog } from '../common/ConfirmDialog'
import { EmptyState } from '../common/EmptyState'
import { LoadingState } from '../common/LoadingState'
import { SectionHeader } from '../common/SectionHeader'
import { Button } from '../common/Button'
import { CreateRelationDialog } from './CreateRelationDialog'
import { EditRelationLabelDialog } from './EditRelationLabelDialog'
import { RelationTile } from './RelationTile'

interface RelatedCardsSectionProps {
  card: CardRecord
}

/**
 * Cartes liées à une carte, dans les deux sens et tous espaces confondus. Indépendant de la
 * hiérarchie parent/enfant : aucune relation n'est jamais déduite de l'imbrication.
 */
export function RelatedCardsSection({ card }: RelatedCardsSectionProps) {
  const related = useRelatedCards(card.id)
  const workspaces = useWorkspaces()

  const [createOpen, setCreateOpen] = useState(false)
  // L'élément visé est conservé après la fermeture de la fenêtre : celle-ci reste montée.
  const [editing, setEditing] = useState<{ item: RelatedCard; open: boolean } | null>(null)
  const [removing, setRemoving] = useState<{ item: RelatedCard; open: boolean } | null>(null)

  const removal = useAsyncAction(deleteRelation)

  const workspaceNames = useMemo(
    () => new Map((workspaces.data ?? []).map((workspace) => [workspace.id, workspace.name] as const)),
    [workspaces.data],
  )
  const relatedCardIds = useMemo(
    () => new Set((related.data ?? []).map((item) => item.card.id)),
    [related.data],
  )

  const addButton = (
    <Button size="sm" icon={<Plus size={14} aria-hidden="true" />} onClick={() => setCreateOpen(true)}>
      Relier une carte
    </Button>
  )

  const items = related.data ?? []

  const handleRemove = async () => {
    if (!removing) return
    const result = await removal.run(removing.item.relation.id)
    if (result.ok) setRemoving({ ...removing, open: false })
  }

  const closeRemoval = () => {
    removal.clearError()
    setRemoving((current) => (current ? { ...current, open: false } : null))
  }

  return (
    <section aria-label="Cartes liées" className="mt-10">
      <SectionHeader
        title="Cartes liées"
        description="Reliées librement, quels que soient leur espace ou leur place dans la hiérarchie."
        action={items.length > 0 ? addButton : undefined}
      />

      {related.error ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-tone-rose/40 bg-tone-rose/10 px-4 py-3 text-sm text-ink"
        >
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-tone-rose" aria-hidden="true" />
          <span>Impossible de charger les cartes liées. {describeError(related.error)}</span>
        </div>
      ) : related.isLoading ? (
        <LoadingState label="Chargement des cartes liées…" />
      ) : items.length === 0 ? (
        <EmptyState
          compact
          icon={Link2}
          title="Aucune carte liée"
          description="Reliez cette carte à une autre, dans cet espace ou dans un autre, pour faire apparaître les liens entre vos idées."
          action={addButton}
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {items.map((item) => (
            <RelationTile
              key={item.relation.id}
              item={item}
              currentTitle={card.title}
              workspaceName={workspaceNames.get(item.card.workspaceId)}
              onEdit={() => setEditing({ item, open: true })}
              onRemove={() => setRemoving({ item, open: true })}
            />
          ))}
        </ul>
      )}

      <CreateRelationDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        card={card}
        relatedCardIds={relatedCardIds}
        workspaceNames={workspaceNames}
      />

      {editing && (
        <EditRelationLabelDialog
          key={`${editing.item.relation.id}:${editing.item.relation.label}`}
          open={editing.open}
          item={editing.item}
          currentTitle={card.title}
          onClose={() => setEditing({ ...editing, open: false })}
        />
      )}

      <ConfirmDialog
        open={removing?.open ?? false}
        title="Supprimer cette relation ?"
        description={
          removing
            ? `La relation avec « ${removing.item.card.title} » sera supprimée. Les deux cartes sont conservées.`
            : undefined
        }
        confirmLabel="Supprimer la relation"
        pendingLabel="Suppression…"
        tone="danger"
        isPending={removal.isPending}
        error={removal.error}
        onConfirm={() => void handleRemove()}
        onCancel={closeRemoval}
      />
    </section>
  )
}
