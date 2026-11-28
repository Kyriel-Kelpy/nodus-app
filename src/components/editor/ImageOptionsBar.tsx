import { useEditorState } from '@tiptap/react'
import type { Editor } from '@tiptap/react'
import { NodeSelection } from '@tiptap/pm/state'
import { ImageIcon, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { useImageUrl } from '../../hooks/useImageUrl'
import { buttonClasses } from '../../utils/buttonClasses'
import { FORM_CONTROL_CLASSES } from '../../utils/formClasses'

const MAX_ALT_LENGTH = 300

interface SelectedImage {
  /** Position du nœud dans le document : sert à réinitialiser le panneau d'une image à l'autre. */
  from: number
  imageId: string
  alt: string
}

interface ImageOptionsBarProps {
  editor: Editor
  disabled?: boolean
  /** Couverture actuelle de la carte, pour indiquer si l'image sélectionnée l'est déjà. */
  coverImageId?: string | null
  /** Si fourni, propose d'utiliser l'image sélectionnée comme couverture. */
  onUseAsCover?: (imageId: string) => void
}

/** Réglages de l'image sélectionnée dans l'éditeur : texte alternatif, couverture, suppression. */
export function ImageOptionsBar({
  editor,
  disabled = false,
  coverImageId = null,
  onUseAsCover,
}: ImageOptionsBarProps) {
  const selected = useEditorState({
    editor,
    selector: ({ editor: current }): SelectedImage | null => {
      const { selection } = current.state
      if (!(selection instanceof NodeSelection) || selection.node.type.name !== 'image') return null
      const { imageId, alt } = selection.node.attrs
      return {
        from: selection.from,
        imageId: typeof imageId === 'string' ? imageId : '',
        alt: typeof alt === 'string' ? alt : '',
      }
    },
  })

  if (!selected) return null
  return (
    <SelectedImagePanel
      key={`${selected.from}:${selected.imageId}`}
      editor={editor}
      selected={selected}
      disabled={disabled}
      coverImageId={coverImageId}
      onUseAsCover={onUseAsCover}
    />
  )
}

interface SelectedImagePanelProps extends Omit<ImageOptionsBarProps, 'editor'> {
  editor: Editor
  selected: SelectedImage
}

function SelectedImagePanel({
  editor,
  selected,
  disabled,
  coverImageId,
  onUseAsCover,
}: SelectedImagePanelProps) {
  const altId = useId()
  const [alt, setAlt] = useState(selected.alt)
  const image = useImageUrl(selected.imageId)

  const isCover = selected.imageId !== '' && selected.imageId === coverImageId
  // Une image introuvable ne peut pas devenir couverture (le service la refuserait à l'enregistrement).
  const canBeCover = selected.imageId !== '' && image.status === 'ready'

  const handleAltChange = (value: string) => {
    setAlt(value)
    editor.chain().updateAttributes('image', { alt: value }).run()
  }

  return (
    <div
      role="group"
      aria-label="Image sélectionnée"
      className="flex flex-wrap items-end gap-3 border-b border-line bg-raised/40 px-3 py-2.5"
    >
      <div className="min-w-48 flex-1">
        <label htmlFor={altId} className="block text-xs text-muted">
          Texte alternatif
        </label>
        <input
          id={altId}
          type="text"
          maxLength={MAX_ALT_LENGTH}
          value={alt}
          disabled={disabled}
          placeholder="Décrivez l’image pour les lecteurs d’écran"
          onChange={(event) => handleAltChange(event.target.value)}
          onKeyDown={(event) => {
            // Entrée ne doit pas envoyer le formulaire de la carte : elle rend la main à l'éditeur.
            if (event.key !== 'Enter') return
            event.preventDefault()
            editor.commands.focus()
          }}
          className={`${FORM_CONTROL_CLASSES} mt-1`}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {onUseAsCover && (
          <button
            type="button"
            aria-pressed={isCover}
            disabled={disabled || isCover || !canBeCover}
            onClick={() => onUseAsCover(selected.imageId)}
            className={buttonClasses('secondary', 'sm')}
          >
            <ImageIcon size={14} aria-hidden="true" />
            {isCover ? 'Couverture actuelle' : 'Utiliser comme couverture'}
          </button>
        )}
        <button
          type="button"
          disabled={disabled}
          onClick={() => editor.chain().focus().deleteSelection().run()}
          className={buttonClasses('secondary', 'sm')}
        >
          <Trash2 size={14} aria-hidden="true" />
          Supprimer l’image
        </button>
      </div>
    </div>
  )
}
