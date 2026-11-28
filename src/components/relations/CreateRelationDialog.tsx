import { Check, Search } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { useLiveData } from '../../hooks/useLiveData'
import { createRelation, searchCards } from '../../services/database'
import type { RelationDirection } from '../../services/database'
import { LIMITS } from '../../services/database/validation'
import type { CardRecord } from '../../types/models'
import { ACCENT_SWATCH_CLASSES } from '../../utils/accentColors'
import { buttonClasses } from '../../utils/buttonClasses'
import { describeError } from '../../utils/describeError'
import { FORM_CONTROL_CLASSES } from '../../utils/formClasses'
import { CARD_TYPE_META } from '../../utils/cardTypes'
import { Button } from '../common/Button'
import { Dialog } from '../common/Dialog'
import { FormField } from '../common/FormField'

const RESULT_LIMIT = 30

interface CreateRelationDialogProps {
  open: boolean
  onClose: () => void
  /** Carte depuis laquelle on crée la relation. */
  card: CardRecord
  /** Cartes déjà reliées à celle-ci (dans un sens ou dans l'autre) : le service refuse les doublons. */
  relatedCardIds: ReadonlySet<string>
  workspaceNames: ReadonlyMap<string, string>
}

/** Recherche d'une carte (tous espaces), choix du sens et du libellé, puis création de la relation. */
export function CreateRelationDialog({
  open,
  onClose,
  card,
  relatedCardIds,
  workspaceNames,
}: CreateRelationDialogProps) {
  const searchId = useId()
  const labelId = useId()
  const formId = useId()

  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [selected, setSelected] = useState<CardRecord | null>(null)
  const [direction, setDirection] = useState<RelationDirection>('outgoing')
  const [label, setLabel] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 200)
    return () => clearTimeout(timer)
  }, [query])

  // La recherche ne tourne que fenêtre ouverte.
  const results = useLiveData<CardRecord[]>(
    () => (open ? searchCards(debouncedQuery, { excludeId: card.id, limit: RESULT_LIMIT }) : Promise.resolve([])),
    [open, debouncedQuery, card.id],
  )

  const { run, isPending, error, clearError } = useAsyncAction(createRelation)

  const close = () => {
    setQuery('')
    setDebouncedQuery('')
    setSelected(null)
    setDirection('outgoing')
    setLabel('')
    clearError()
    onClose()
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selected) return
    const [sourceCardId, targetCardId] =
      direction === 'outgoing' ? [card.id, selected.id] : [selected.id, card.id]
    const result = await run({ sourceCardId, targetCardId, label })
    if (result.ok) close()
  }

  const list = results.data ?? []
  const hasQuery = debouncedQuery.trim() !== ''

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Relier une carte"
      description={`Depuis « ${card.title} ». Les cartes de tous les espaces peuvent être reliées.`}
      dismissible={!isPending}
      footer={
        <>
          <button type="button" disabled={isPending} onClick={close} className={buttonClasses('secondary', 'md')}>
            Annuler
          </button>
          <Button type="submit" form={formId} disabled={isPending || !selected}>
            {isPending ? 'Création…' : 'Créer la relation'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={(event) => void handleSubmit(event)} className="space-y-5">
        <FormField label="Rechercher une carte" htmlFor={searchId}>
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
              aria-hidden="true"
            />
            <input
              id={searchId}
              type="search"
              autoFocus
              value={query}
              disabled={isPending}
              placeholder="Titre ou résumé"
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                // Entrée ne doit pas valider le formulaire depuis la recherche.
                if (event.key === 'Enter') event.preventDefault()
              }}
              className={`${FORM_CONTROL_CLASSES} pl-9`}
            />
          </div>

          <div aria-live="polite" className="mt-3">
            {results.error ? (
              <p role="alert" className="text-sm text-tone-rose">
                {describeError(results.error)}
              </p>
            ) : results.isLoading ? (
              <p className="py-3 text-sm text-muted">Recherche…</p>
            ) : list.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line px-4 py-5 text-center text-sm text-muted">
                {hasQuery
                  ? `Aucune carte ne correspond à « ${debouncedQuery.trim()} ».`
                  : 'Aucune autre carte à relier pour l’instant.'}
              </p>
            ) : (
              <>
                <ul
                  aria-label={hasQuery ? 'Résultats de la recherche' : 'Cartes récentes'}
                  className="max-h-60 divide-y divide-line overflow-y-auto rounded-lg border border-line"
                >
                  {list.map((candidate) => {
                    const alreadyRelated = relatedCardIds.has(candidate.id)
                    const isSelected = selected?.id === candidate.id
                    const { icon: TypeIcon, label: typeLabel } = CARD_TYPE_META[candidate.type]
                    return (
                      <li key={candidate.id}>
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          disabled={isPending || alreadyRelated}
                          onClick={() => setSelected(candidate)}
                          className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors disabled:opacity-50 ${
                            isSelected ? 'bg-raised' : 'hover:bg-raised'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-8 w-1 shrink-0 rounded-full ${candidate.color ? ACCENT_SWATCH_CLASSES[candidate.color] : 'bg-line'}`}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm text-ink">{candidate.title}</span>
                            <span className="mt-0.5 flex items-center gap-1.5 text-xs text-faint">
                              <TypeIcon size={12} className="shrink-0" aria-hidden="true" />
                              <span className="shrink-0">{typeLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">
                                {workspaceNames.get(candidate.workspaceId) ?? 'Espace inconnu'}
                              </span>
                            </span>
                          </span>
                          {alreadyRelated ? (
                            <span className="shrink-0 text-xs text-faint">Déjà reliée</span>
                          ) : (
                            isSelected && <Check size={16} className="shrink-0 text-gold" aria-hidden="true" />
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>
                {list.length === RESULT_LIMIT && (
                  <p className="mt-2 text-xs text-faint">
                    Seuls les {RESULT_LIMIT} premiers résultats sont affichés : affinez la recherche.
                  </p>
                )}
              </>
            )}
          </div>
        </FormField>

        {selected && (
          <>
            <fieldset disabled={isPending} className="space-y-2">
              <legend className="mb-2 text-sm font-medium text-ink">Sens de la relation</legend>
              {(
                [
                  ['outgoing', card.title, selected.title],
                  ['incoming', selected.title, card.title],
                ] as const
              ).map(([value, from, to]) => (
                <label
                  key={value}
                  className="flex cursor-pointer items-start gap-3 rounded-lg border border-line px-3 py-2.5 text-sm text-ink has-[:checked]:border-gold/60 has-[:checked]:bg-raised"
                >
                  <input
                    type="radio"
                    name={`${formId}-direction`}
                    value={value}
                    checked={direction === value}
                    onChange={() => setDirection(value)}
                    className="mt-1 accent-[var(--color-gold)]"
                  />
                  <span className="min-w-0 break-words">
                    « {from} » <span aria-hidden="true">→</span>
                    <span className="sr-only">vers</span> « {to} »
                  </span>
                </label>
              ))}
            </fieldset>

            <FormField
              label="Libellé"
              htmlFor={labelId}
              optional
              hint="Il se lit dans le sens choisi (par exemple « connaît ») et n’est jamais inversé automatiquement."
            >
              <input
                id={labelId}
                type="text"
                maxLength={LIMITS.label}
                value={label}
                disabled={isPending}
                onChange={(event) => setLabel(event.target.value)}
                placeholder="connaît, dépend de, se déroule à…"
                className={FORM_CONTROL_CLASSES}
              />
            </FormField>
          </>
        )}

        {error && (
          <p role="alert" className="text-sm text-tone-rose">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  )
}
