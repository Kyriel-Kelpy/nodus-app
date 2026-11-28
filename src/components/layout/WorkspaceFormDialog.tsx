import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { createWorkspace } from '../../services/database'
import { LIMITS } from '../../services/database/validation'
import type { AccentColor, WorkspaceRecord } from '../../types/models'
import { buttonClasses } from '../../utils/buttonClasses'
import { FORM_CONTROL_CLASSES } from '../../utils/formClasses'
import { Button } from '../common/Button'
import { ColorPicker } from '../common/ColorPicker'
import { Dialog } from '../common/Dialog'
import { FormField } from '../common/FormField'

interface WorkspaceFormDialogProps {
  open: boolean
  onClose: () => void
  onCreated: (workspace: WorkspaceRecord) => void
}

/** Création d'un espace : nom, description facultative et couleur (Doré par défaut). */
export function WorkspaceFormDialog({ open, onClose, onCreated }: WorkspaceFormDialogProps) {
  const formId = useId()
  const nameId = useId()
  const descriptionId = useId()

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState<AccentColor>('gold')
  const [wasOpen, setWasOpen] = useState(open)

  const { run, isPending, error, clearError } = useAsyncAction(createWorkspace)

  // Réinitialise le formulaire à chaque ouverture (ajustement d'état pendant le rendu).
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setName('')
      setDescription('')
      setColor('gold')
      clearError()
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const result = await run({ name, description, color })
    if (result.ok) onCreated(result.value)
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Nouvel espace"
      description="Un espace regroupe les cartes d’un même projet, sujet ou univers."
      dismissible={!isPending}
      footer={
        <>
          <button
            type="button"
            disabled={isPending}
            onClick={onClose}
            className={buttonClasses('secondary', 'md')}
          >
            Annuler
          </button>
          <Button type="submit" form={formId} disabled={isPending}>
            {isPending ? 'Création…' : 'Créer l’espace'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-5">
        <FormField label="Nom" htmlFor={nameId}>
          <input
            id={nameId}
            type="text"
            required
            maxLength={LIMITS.name}
            value={name}
            disabled={isPending}
            onChange={(event) => setName(event.target.value)}
            className={FORM_CONTROL_CLASSES}
          />
        </FormField>

        <FormField label="Description" htmlFor={descriptionId} optional>
          <textarea
            id={descriptionId}
            rows={3}
            maxLength={LIMITS.description}
            value={description}
            disabled={isPending}
            onChange={(event) => setDescription(event.target.value)}
            className={FORM_CONTROL_CLASSES}
          />
        </FormField>

        <FormField label="Couleur">
          <ColorPicker
            legend="Couleur de l’espace"
            value={color}
            onChange={(next) => {
              if (next) setColor(next)
            }}
            disabled={isPending}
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
      </form>
    </Dialog>
  )
}