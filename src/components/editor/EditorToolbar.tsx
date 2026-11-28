import { useEditorState } from '@tiptap/react'
import type { Editor } from '@tiptap/react'
import {
  Bold,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Undo2,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useRef } from 'react'
import type { ChangeEvent } from 'react'
import { ACCEPTED_IMAGE_MIME_TYPES } from '../../services/database'

const IMAGE_ACCEPT = ACCEPTED_IMAGE_MIME_TYPES.join(',')

interface ToolbarButtonProps {
  label: string
  icon: LucideIcon
  onClick: () => void
  /** Défini uniquement pour les boutons à bascule (gras, listes…). */
  active?: boolean
  disabled?: boolean
}

function ToolbarButton({ label, icon: Icon, onClick, active, disabled }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      // Garde le focus et la sélection dans l'éditeur.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`grid size-8 place-items-center rounded-md transition-colors disabled:pointer-events-none disabled:opacity-40 ${
        active ? 'bg-raised text-gold' : 'text-muted hover:bg-raised hover:text-ink'
      }`}
    >
      <Icon size={16} aria-hidden="true" />
    </button>
  )
}

function Separator() {
  return <span aria-hidden="true" className="mx-1 h-5 w-px bg-line" />
}

interface EditorToolbarProps {
  editor: Editor
  disabled?: boolean
  /** Si fourni, affiche le bouton d'insertion d'image et reçoit les fichiers choisis. */
  onPickImages?: (files: File[]) => void
}

export function EditorToolbar({ editor, disabled = false, onPickImages }: EditorToolbarProps) {
  const imageInputRef = useRef<HTMLInputElement>(null)

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    // Permet de choisir à nouveau le même fichier ensuite.
    event.target.value = ''
    if (files.length > 0) onPickImages?.(files)
  }

  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      isBold: current.isActive('bold'),
      isItalic: current.isActive('italic'),
      isHeading2: current.isActive('heading', { level: 2 }),
      isHeading3: current.isActive('heading', { level: 3 }),
      isBulletList: current.isActive('bulletList'),
      isOrderedList: current.isActive('orderedList'),
      isBlockquote: current.isActive('blockquote'),
      canUndo: current.can().undo(),
      canRedo: current.can().redo(),
    }),
  })

  return (
    <div
      role="toolbar"
      aria-label="Mise en forme"
      className="flex flex-wrap items-center gap-0.5 border-b border-line p-1.5"
    >
      <ToolbarButton
        label="Gras"
        icon={Bold}
        active={state.isBold}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleBold().run()}
      />
      <ToolbarButton
        label="Italique"
        icon={Italic}
        active={state.isItalic}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      />
      <Separator />
      <ToolbarButton
        label="Titre"
        icon={Heading2}
        active={state.isHeading2}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
      />
      <ToolbarButton
        label="Sous-titre"
        icon={Heading3}
        active={state.isHeading3}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
      />
      <Separator />
      <ToolbarButton
        label="Liste à puces"
        icon={List}
        active={state.isBulletList}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      />
      <ToolbarButton
        label="Liste numérotée"
        icon={ListOrdered}
        active={state.isOrderedList}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      />
      <ToolbarButton
        label="Citation"
        icon={Quote}
        active={state.isBlockquote}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
      />
      {onPickImages && (
        <>
          <Separator />
          <input
            ref={imageInputRef}
            type="file"
            accept={IMAGE_ACCEPT}
            multiple
            hidden
            onChange={handleImageChange}
          />
          <ToolbarButton
            label="Insérer une image"
            icon={ImagePlus}
            disabled={disabled}
            onClick={() => imageInputRef.current?.click()}
          />
        </>
      )}
      <Separator />
      <ToolbarButton
        label="Annuler"
        icon={Undo2}
        disabled={disabled || !state.canUndo}
        onClick={() => editor.chain().focus().undo().run()}
      />
      <ToolbarButton
        label="Rétablir"
        icon={Redo2}
        disabled={disabled || !state.canRedo}
        onClick={() => editor.chain().focus().redo().run()}
      />
    </div>
  )
}