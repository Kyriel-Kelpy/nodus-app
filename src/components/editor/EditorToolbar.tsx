import { useEditorState } from '@tiptap/react'
import type { Editor } from '@tiptap/react'
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Undo2,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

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
}

export function EditorToolbar({ editor, disabled = false }: EditorToolbarProps) {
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