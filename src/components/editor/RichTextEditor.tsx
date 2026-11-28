import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import type { Editor } from '@tiptap/react'
import { NodeSelection, TextSelection } from '@tiptap/pm/state'
import { Loader2, X } from 'lucide-react'
import { useCallback, useEffect, useRef } from 'react'
import type { CardContent } from '../../types/models'
import { EDITOR_EXTENSIONS } from './editorExtensions'
import { EditorToolbar } from './EditorToolbar'
import { ImageOptionsBar } from './ImageOptionsBar'
import { useImageInsertion } from './useImageInsertion'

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
  /** Signale un import d'image en cours : le formulaire ne doit pas enregistrer avant la fin. */
  onImageBusyChange?: (busy: boolean) => void
  /** Couverture actuelle de la carte (pour l'indiquer dans les réglages d'image). */
  coverImageId?: string | null
  /** Si fourni, une image du contenu peut être choisie comme couverture. */
  onUseAsCover?: (imageId: string) => void
}

export function RichTextEditor({
  initialContent,
  onChange,
  label = 'Contenu de la carte',
  placeholder = 'Écrivez ici…',
  disabled = false,
  autoFocus = false,
  onImageBusyChange,
  coverImageId = null,
  onUseAsCover,
}: RichTextEditorProps) {
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })

  // L'éditeur n'existe qu'après le premier rendu : les gestionnaires de collage et de dépôt,
  // définis à sa création, le retrouvent par cette référence.
  const editorRef = useRef<Editor | null>(null)
  const getEditor = useCallback(() => editorRef.current, [])
  const images = useImageInsertion(getEditor)
  const insertFilesRef = useRef(images.insertFiles)
  useEffect(() => {
    insertFilesRef.current = images.insertFiles
  })

  const onImageBusyChangeRef = useRef(onImageBusyChange)
  useEffect(() => {
    onImageBusyChangeRef.current = onImageBusyChange
  })
  const imagesBusy = images.isBusy
  useEffect(() => {
    onImageBusyChangeRef.current?.(imagesBusy)
  }, [imagesBusy])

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
      // Image collée (capture d'écran, « copier l'image ») : seulement si le presse-papiers ne
      // contient pas de texte, pour ne pas remplacer un collage de texte (tableur, page web…).
      handlePaste: (_view, event) => {
        const data = event.clipboardData
        if (!data) return false
        const files = Array.from(data.files).filter((file) => file.type.startsWith('image/'))
        if (files.length === 0 || data.getData('text/plain').trim() !== '') return false
        event.preventDefault()
        void insertFilesRef.current(files)
        return true
      },
      // Fichier déposé depuis l'extérieur. Le déplacement d'un bloc de l'éditeur (`moved`) reste géré par TipTap.
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false
        const files = Array.from(event.dataTransfer?.files ?? [])
        if (files.length === 0) return false
        // Sans cela, le navigateur ouvrirait le fichier à la place de la page.
        event.preventDefault()
        const target = view.posAtCoords({ left: event.clientX, top: event.clientY })
        void insertFilesRef.current(files, target?.pos)
        return true
      },
    },
    onCreate: ({ editor: created }) => {
      lastEmittedRef.current = fingerprint(created)
      // Un contenu qui commence par une image s'ouvre avec cette image « sélectionnée » par défaut :
      // on replace le curseur dans le texte, pour ne pas afficher ses réglages sans action de l'utilisateur.
      const { state } = created
      if (state.selection instanceof NodeSelection) {
        const end = state.doc.resolve(state.doc.content.size)
        created.view.dispatch(
          state.tr.setSelection(TextSelection.near(end, -1)).setMeta('addToHistory', false),
        )
      }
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
    editorRef.current = editor
  }, [editor])

  useEffect(() => {
    editor?.setEditable(!disabled)
  }, [editor, disabled])

  const isEmpty = useEditorState({
    editor,
    selector: ({ editor: current }) => current?.isEmpty ?? true,
  })

  return (
    <div className="rounded-xl border border-line bg-surface transition-colors focus-within:border-gold/60">
      {editor && (
        <EditorToolbar
          editor={editor}
          disabled={disabled}
          onPickImages={(files) => void images.insertFiles(files)}
        />
      )}
      {editor && (
        <ImageOptionsBar
          editor={editor}
          disabled={disabled}
          coverImageId={coverImageId}
          onUseAsCover={onUseAsCover}
        />
      )}
      {images.isBusy && (
        <p
          role="status"
          className="flex items-center gap-2 border-b border-line px-4 py-2 text-xs text-muted"
        >
          <Loader2 size={14} className="animate-spin" aria-hidden="true" />
          Import de l’image en cours…
        </p>
      )}
      {images.error && (
        <p
          role="alert"
          className="flex items-start gap-3 border-b border-tone-rose/40 bg-tone-rose/10 px-4 py-2.5 text-sm text-ink"
        >
          <span className="flex-1">{images.error}</span>
          <button
            type="button"
            onClick={images.clearError}
            aria-label="Fermer le message"
            className="grid size-6 shrink-0 place-items-center rounded-md text-muted hover:bg-raised hover:text-ink"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </p>
      )}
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