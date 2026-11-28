import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { updateRelationLabel } from '../../services/database'
import type { RelatedCard } from '../../services/database'
import { LIMITS } from '../../services/database/validation'
import { FORM_CONTROL_CLASSES } from '../../utils/formClasses'
import { Button } from '../common/Button'
import { Dialog } from '../common/Dialog'
import { FormField } from '../common/FormField'
import { buttonClasses } from '../../utils/buttonClasses'

interface EditRelationLabelDialogProps {
  open: boolean
  /** Relation à modifier. À remonter avec une `key` propre à la relation (état initial lu au montage). */
  item: RelatedCard
  currentTitle: string
  onClose: () => void
}

/** Modification du libellé d'une relation. Le sens (source → cible) n'est jamais modifié. */
export function EditRelationLabelDialog({ open, item, currentTitle, onClose }: EditRelationLabelDialogProps) {
  const inputId = useId()
  const formId = useId()
  const [label, setLabel] = useState(item.relation.label)
  const { run, isPending, error, clearError } = useAsyncAction(updateRelationLabel)

  const [from, to] =
    item.direction === 'outgoing' ? [currentTitle, item.card.title] : [item.card.title, currentTitle]

  const close = () => {
    setLabel(item.relation.label)
    clearError()
    onClose()
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (label.trim() === item.relation.label) {
      close()
      return
    }
    const result = await run(item.relation.id, label)
    if (result.ok) {
      clearError()
      onClose()
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Modifier le libellé"
      description={`« ${from} » → « ${to} »`}
      dismissible={!isPending}
      footer={
        <>
          <button type="button" disabled={isPending} onClick={close} className={buttonClasses('secondary', 'md')}>
            Annuler
          </button>
          <Button type="submit" form={formId} disabled={isPending}>
            {isPending ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
        <FormField
          label="Libellé"
          htmlFor={inputId}
          optional
          hint="Le libellé se lit dans le sens de la flèche, de la première carte vers la seconde."
        >
          <input
            id={inputId}
            type="text"
            autoFocus
            maxLength={LIMITS.label}
            value={label}
            disabled={isPending}
            onChange={(event) => setLabel(event.target.value)}
            className={FORM_CONTROL_CLASSES}
          />
        </FormField>
        {error && (
          <p role="alert" className="text-sm text-tone-rose">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  )
}
