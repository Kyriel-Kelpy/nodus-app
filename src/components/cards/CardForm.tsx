import { useId, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { CARD_TYPES } from '../../types/models'
import type { AccentColor, CardContent, CardRecord, CardType } from '../../types/models'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { collectContentImageIds } from '../../services/database'
import { LIMITS } from '../../services/database/validation'
import { buttonClasses } from '../../utils/buttonClasses'
import { CARD_TYPE_META } from '../../utils/cardTypes'
import { FORM_CONTROL_CLASSES } from '../../utils/formClasses'
import { Button } from '../common/Button'
import { ColorPicker } from '../common/ColorPicker'
import { FormField } from '../common/FormField'
import { UnsavedChangesGuard } from '../common/UnsavedChangesGuard'
import { RichTextEditor } from '../editor/RichTextEditor'
import { CoverField } from './CoverField'

export interface CardFormValues {
  title: string
  type: CardType
  color: AccentColor | null
  description: string
  content: CardContent
  /** Identifiant de l'image de couverture (table `images`), ou null. */
  cover: string | null
}

export interface WorkspaceOption {
  id: string
  name: string
}

interface CardFormProps {
  mode: 'create' | 'edit'
  initialValues: CardFormValues
  /** Création : espaces proposés et espace présélectionné. */
  workspaceOptions?: WorkspaceOption[]
  initialWorkspaceId?: string
  /** Modification : espace et parent, affichés en lecture seule. */
  readOnlyContext?: { workspaceName: string; parentTitle: string | null }
  cancelTo: string
  /** Appelle le service d'enregistrement : les règles métier restent dans les services. */
  onSubmit: (values: CardFormValues, workspaceId: string) => Promise<CardRecord>
  onSaved: (card: CardRecord) => void
}

/**
 * Formulaire partagé par la création et la modification d'une carte.
 * Les valeurs initiales ne sont lues qu'au montage : une mise à jour en direct de la
 * carte pendant la saisie ne remplace pas ce que l'utilisateur est en train d'écrire.
 */
export function CardForm({
  mode,
  initialValues,
  workspaceOptions = [],
  initialWorkspaceId = '',
  readOnlyContext,
  cancelTo,
  onSubmit,
  onSaved,
}: CardFormProps) {
  const ids = { title: useId(), type: useId(), workspace: useId(), description: useId() }

  const [title, setTitle] = useState(initialValues.title)
  const [type, setType] = useState<CardType>(initialValues.type)
  const [color, setColor] = useState<AccentColor | null>(initialValues.color)
  const [description, setDescription] = useState(initialValues.description)
  const [content, setContent] = useState<CardContent>(initialValues.content)
  const [cover, setCover] = useState<string | null>(initialValues.cover)
  const [coverBusy, setCoverBusy] = useState(false)
  const [contentImageBusy, setContentImageBusy] = useState(false)
  const [contentTouched, setContentTouched] = useState(false)
  const [workspaceId, setWorkspaceId] = useState(initialWorkspaceId)
  const [isSaved, setIsSaved] = useState(false)

  const { run, isPending, error } = useAsyncAction(onSubmit)
  const contentImageIds = useMemo(() => collectContentImageIds(content), [content])
  const imageImportBusy = coverBusy || contentImageBusy

  const isDirty =
    title !== initialValues.title ||
    type !== initialValues.type ||
    color !== initialValues.color ||
    description !== initialValues.description ||
    cover !== initialValues.cover ||
    workspaceId !== initialWorkspaceId ||
    contentTouched

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // Un import d'image en cours n'est pas encore dans le formulaire : on attend sa fin.
    if (imageImportBusy) return
    const result = await run({ title, type, color, description, content, cover }, workspaceId)
    if (result.ok) {
      setIsSaved(true)
      onSaved(result.value)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-7">
      <UnsavedChangesGuard when={isDirty && !isSaved} />

      {readOnlyContext && (
        <p className="rounded-lg border border-line bg-surface px-4 py-3 text-sm text-muted">
          Espace : <span className="text-ink">{readOnlyContext.workspaceName}</span>
          {readOnlyContext.parentTitle !== null && (
            <>
              {' · '}Sous-carte de : <span className="text-ink">{readOnlyContext.parentTitle}</span>
            </>
          )}
        </p>
      )}

      <FormField label="Titre" htmlFor={ids.title}>
        <input
          id={ids.title}
          type="text"
          required
          maxLength={LIMITS.title}
          autoFocus={mode === 'create'}
          value={title}
          disabled={isPending}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Donnez un titre à votre carte"
          className={`${FORM_CONTROL_CLASSES} font-display text-lg`}
        />
      </FormField>

      <div className="grid gap-7 sm:grid-cols-2">
        <FormField label="Type" htmlFor={ids.type}>
          <select
            id={ids.type}
            value={type}
            disabled={isPending}
            onChange={(event) => {
              const next = CARD_TYPES.find((candidate) => candidate === event.target.value)
              if (next) setType(next)
            }}
            className={FORM_CONTROL_CLASSES}
          >
            {CARD_TYPES.map((candidate) => (
              <option key={candidate} value={candidate}>
                {CARD_TYPE_META[candidate].label}
              </option>
            ))}
          </select>
        </FormField>

        {mode === 'create' && (
          <FormField label="Espace" htmlFor={ids.workspace}>
            <select
              id={ids.workspace}
              value={workspaceId}
              disabled={isPending}
              onChange={(event) => setWorkspaceId(event.target.value)}
              className={FORM_CONTROL_CLASSES}
            >
              {workspaceOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          </FormField>
        )}
      </div>

      <FormField label="Couleur">
        <ColorPicker value={color} onChange={setColor} allowNone disabled={isPending} />
      </FormField>

      <FormField
        label="Résumé"
        htmlFor={ids.description}
        optional
        hint="Une phrase pour retrouver la carte d’un coup d’œil."
      >
        <textarea
          id={ids.description}
          rows={3}
          maxLength={LIMITS.description}
          value={description}
          disabled={isPending}
          onChange={(event) => setDescription(event.target.value)}
          className={FORM_CONTROL_CLASSES}
        />
      </FormField>

      <FormField label="Couverture" optional>
        <CoverField
          value={cover}
          onChange={setCover}
          onBusyChange={setCoverBusy}
          contentImageIds={contentImageIds}
          disabled={isPending}
        />
      </FormField>

      <FormField label="Contenu" optional>
        <RichTextEditor
          initialContent={initialValues.content}
          panelTitle={title.trim() || 'Carte sans titre'}
          disabled={isPending}
          onImageBusyChange={setContentImageBusy}
          coverImageId={cover}
          onUseAsCover={setCover}
          onChange={(next) => {
            setContent(next)
            setContentTouched(true)
          }}
        />
      </FormField>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-tone-rose/40 bg-tone-rose/10 px-4 py-3 text-sm text-ink"
        >
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-6">
        <Link to={cancelTo} className={buttonClasses('secondary', 'md')}>
          Annuler
        </Link>
        <Button type="submit" disabled={isPending || imageImportBusy}>
          {isPending ? 'Enregistrement…' : mode === 'create' ? 'Créer la carte' : 'Enregistrer'}
        </Button>
      </div>
    </form>
  )
}