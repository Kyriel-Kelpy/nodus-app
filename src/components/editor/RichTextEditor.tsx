import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import type { Editor } from '@tiptap/react'
import { useEffect, useRef } from 'react'
import type { CardContent } from '../../types/models'
import { EDITOR_EXTENSIONS } from './editorExtensions'
import { EditorToolbar } from './EditorToolbar'

/** Empreinte du contenu, pour détecter une vraie modification. */
function fingerprint(editor: Editor): string {
  return editor.isEmpty ? 'null' : JSON.stringify(editor.getJSON())
}

interface RichTextEditorProps {
  /** Contenu de départ, lu une seule fois : pour le réinitialiser, remonter le composant (prop `key`). */
  initialContent: CardContent
  /** Reçoit le document JSON TipTap, ou null si l'éditeur est vide. */
  onChange: (content: CardContent) => void
  label?: string
  placeholder?: string
  disabled?: boolean
  autoFocus?: boolean
}

export function RichTextEditor({
  initialContent,
  onChange,
  label = 'Contenu de la carte',
  placeholder = 'Écrivez ici…',
  disabled = false,
  autoFocus = false,
}: RichTextEditorProps) {
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })

  // TipTap émet un « update » à l'initialisation : on ne signale que les vrais changements.
  const lastEmittedRef = useRef<string | null>(null)

  const editor = useEditor({
    extensions: EDITOR_EXTENSIONS,
    content: initialContent,
    editable: !disabled,
    autofocus: autoFocus ? 'end' : false,
    editorProps: {
      attributes: {
        class: 'nodus-prose min-h-56 px-4 py-3 outline-none',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': label,
      },
    },
    onCreate: ({ editor: created }) => {
      lastEmittedRef.current = fingerprint(created)
    },
    onUpdate: ({ editor: current }) => {
      const next = fingerprint(current)
      // « update » d'initialisation : TipTap l'émet avant « create ». Simple mise en référence.
      if (lastEmittedRef.current === null) {
        lastEmittedRef.current = next
        return
      }
      if (next === lastEmittedRef.current) return
      lastEmittedRef.current = next
      onChangeRef.current(current.isEmpty ? null : current.getJSON())
    },
  })

  useEffect(() => {
    editor?.setEditable(!disabled)
  }, [editor, disabled])

  const isEmpty = useEditorState({
    editor,
    selector: ({ editor: current }) => current?.isEmpty ?? true,
  })

  return (
    <div className="rounded-xl border border-line bg-surface transition-colors focus-within:border-gold/60">
      {editor && <EditorToolbar editor={editor} disabled={disabled} />}
      <div className="relative">
        {isEmpty && (
          <p
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-3 text-faint"
          >
            {placeholder}
          </p>
        )}
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}